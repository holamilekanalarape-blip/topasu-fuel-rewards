import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import {
  makeFleetId,
  makeIdempotencyKey,
  makeReferralCode,
  makeTicketCode,
  makeTxId,
  makeVehicleId,
} from "./ids";
import { computeEarn, redemptionKobo, scoreRisk } from "./rewards";
import type {
  FleetSnapshot,
  FuelProduct,
  FuelTx,
  LedgerEntry,
  MerchantTicket,
  Pump,
  RewardRule,
  Station,
  StationWithMeta,
  WalletSnapshot,
} from "./types";

type Sql = Awaited<ReturnType<typeof getSql>>;

async function loadRules(sql: Sql) {
  return sql<RewardRule>`
    select id, code, name, naira_per_point, multiplier::text as multiplier,
           bonus_points, active, rule_window, notes
    from reward_rules
    order by id
  `;
}

async function pointsOf(sql: Sql, userId: string) {
  const rows = await sql<{ pts: number }>`
    select coalesce(sum(points), 0)::int as pts
    from reward_ledger
    where user_id = ${userId}
  `;
  return rows[0]?.pts ?? 0;
}

async function creditPoints(
  sql: Sql,
  args: {
    userId: string;
    type: string;
    points: number;
    description: string;
    refType?: string;
    refId?: string;
  },
) {
  if (!args.points) return;
  await sql`
    insert into reward_ledger (user_id, entry_type, points, description, ref_type, ref_id)
    values (${args.userId}, ${args.type}, ${args.points}, ${args.description}, ${args.refType ?? null}, ${args.refId ?? null})
  `;
}

async function notify(
  sql: Sql,
  userId: string,
  title: string,
  body: string,
  kind: string,
) {
  await sql`
    insert into notifications (user_id, title, body, kind)
    values (${userId}, ${title}, ${body}, ${kind})
  `;
}

async function ensureAccount(sql: Sql, userId: string, displayName: string | null) {
  const existing = await sql<{ user_id: string }>`
    select user_id from profiles where user_id = ${userId}
  `;
  if (existing.length) return false;
  const code = makeReferralCode(userId);
  await sql`
    insert into profiles (user_id, display_name, referral_code)
    values (${userId}, ${displayName}, ${code})
  `;
  await sql`insert into wallets (user_id) values (${userId})`;
  await creditPoints(sql, {
    userId,
    type: "WELCOME_BONUS",
    points: 250,
    description: "Welcome to TOPASU Rewards",
  });
  await notify(
    sql,
    userId,
    "Wallet opened",
    "250 TOPASU points credited. Points are loyalty value inside TOPASU — not a cryptocurrency.",
    "wallet",
  );
  return true;
}

async function loadStations(sql: Sql): Promise<StationWithMeta[]> {
  const stations = await sql<Station>`
    select id, name, area, address, lat, lng, status, partner_tier
    from stations order by name
  `;
  const pumps = await sql<Pump>`
    select id, station_id, pump_number, product_code, status from pumps order by pump_number
  `;
  return stations.map((s) => ({
    ...s,
    pumps: pumps.filter((p) => p.station_id === s.id),
  }));
}

async function loadWallet(sql: Sql, userId: string): Promise<WalletSnapshot> {
  const profile = await sql<{
    display_name: string | null;
    phone: string | null;
    pin_set: boolean;
    referral_code: string;
    kyc_status: string;
  }>`
    select display_name, phone, pin_set, referral_code, kyc_status
    from profiles where user_id = ${userId}
  `;
  const wallet = await sql<{ fuel_credit_kobo: number }>`
    select fuel_credit_kobo from wallets where user_id = ${userId}
  `;
  const first = await sql<{ n: number }>`
    select count(*)::int as n from fuel_transactions
    where user_id = ${userId} and status = 'paid'
  `;
  return {
    points: await pointsOf(sql, userId),
    fuel_credit_kobo: wallet[0]?.fuel_credit_kobo ?? 0,
    referral_code: profile[0]?.referral_code ?? "",
    kyc_status: profile[0]?.kyc_status ?? "unverified",
    display_name: profile[0]?.display_name ?? null,
    phone: profile[0]?.phone ?? null,
    pin_set: profile[0]?.pin_set ?? false,
    first_purchase_done: (first[0]?.n ?? 0) > 0,
  };
}

async function buildQuote(
  sql: Sql,
  userId: string,
  data: {
    station_id: string;
    pump_id: string;
    product_code: string;
    litres: number;
    fleet_vehicle_id?: string;
  },
) {
  const product = await sql<FuelProduct>`
    select code, name, unit, price_kobo from fuel_products where code = ${data.product_code}
  `;
  if (!product[0]) throw new Error("Unknown product");
  const pump = await sql<Pump>`
    select id, station_id, pump_number, product_code, status
    from pumps where id = ${data.pump_id} and station_id = ${data.station_id}
  `;
  if (!pump[0]) throw new Error("Pump not found at this station");
  const station = await sql<Station>`
    select id, name, area, address, lat, lng, status, partner_tier
    from stations where id = ${data.station_id}
  `;
  if (!station[0]) throw new Error("Station not found");
  const amount_kobo = Math.round(data.litres * product[0].price_kobo);
  const paid = await sql<{ n: number }>`
    select count(*)::int as n from fuel_transactions
    where user_id = ${userId} and status = 'paid'
  `;
  const rules = await loadRules(sql);
  const earn = computeEarn({
    amountKobo: amount_kobo,
    rules,
    firstPurchase: (paid[0]?.n ?? 0) === 0,
    fleet: Boolean(data.fleet_vehicle_id),
  });
  return {
    station: station[0],
    pump: pump[0],
    product: product[0],
    litres: data.litres,
    amount_kobo,
    earn,
  };
}

function cashDue(
  amountKobo: number,
  pointsBal: number,
  method: string,
  requested?: number,
) {
  let rewardsApplied = Math.min(requested ?? 0, pointsBal);
  if (method === "rewards") {
    rewardsApplied = Math.min(pointsBal, Math.floor(amountKobo / 100));
  }
  let due = amountKobo - rewardsApplied * 100;
  if (due < 0) {
    rewardsApplied = Math.floor(amountKobo / 100);
    due = 0;
  }
  return { rewardsApplied, due };
}

async function executePay(
  sql: Sql,
  userId: string,
  data: {
    station_id: string;
    pump_id: string;
    product_code: string;
    litres: number;
    fleet_vehicle_id?: string;
    payment_method: "bank" | "card" | "wallet" | "rewards" | "mixed";
    rewards_to_apply?: number;
    idempotency_key?: string;
    provider_ref?: string;
  },
) {
  await ensureAccount(sql, userId, null);
  const key = data.idempotency_key ?? makeIdempotencyKey();
  const existing = await sql<{ id: string; status: string }>`
    select id, status from fuel_transactions where idempotency_key = ${key}
  `;
  if (existing[0]) {
    return { transaction_id: existing[0].id, status: existing[0].status, duplicate: true as const, points_earned: 0, risk: 0, amount_kobo: 0, notes: [] as string[] };
  }

  const quote = await buildQuote(sql, userId, data);
  const pointsBal = await pointsOf(sql, userId);
  const { rewardsApplied, due } = cashDue(
    quote.amount_kobo,
    pointsBal,
    data.payment_method,
    data.rewards_to_apply,
  );

  const wallet = await sql<{ fuel_credit_kobo: number }>`
    select fuel_credit_kobo from wallets where user_id = ${userId}
  `;
  const credit = wallet[0]?.fuel_credit_kobo ?? 0;

  if (data.payment_method === "wallet" && credit < due) {
    throw new Error("Insufficient fuel credit");
  }

  const lastPump = await sql<{ created_at: string }>`
    select created_at::text as created_at from fuel_transactions
    where user_id = ${userId} and pump_id = ${data.pump_id}
    order by created_at desc limit 1
  `;
  const secondsSince = lastPump[0]
    ? (Date.now() - new Date(lastPump[0].created_at).getTime()) / 1000
    : null;
  const risk = scoreRisk({
    amountKobo: quote.amount_kobo,
    litres: data.litres,
    priceKobo: quote.product.price_kobo,
    secondsSinceSamePump: secondsSince,
    farFromStation: false,
  });

  if (data.fleet_vehicle_id) {
    const veh = await sql<{ monthly_limit_kobo: number }>`
      select monthly_limit_kobo from fleet_vehicles
      where id = ${data.fleet_vehicle_id} and owner_user_id = ${userId}
    `;
    if (!veh[0]) throw new Error("Vehicle not found");
    const spent = await sql<{ s: number }>`
      select coalesce(sum(amount_kobo),0)::int as s
      from fuel_transactions
      where fleet_vehicle_id = ${data.fleet_vehicle_id}
        and status = 'paid'
        and date_trunc('month', created_at) = date_trunc('month', now())
    `;
    if ((spent[0]?.s ?? 0) + quote.amount_kobo > veh[0].monthly_limit_kobo) {
      throw new Error("This vehicle has reached its monthly fuel limit");
    }
  }

  const id = makeTxId();
  const holdRewards = risk >= 70;
  const status = holdRewards ? "held" : "paid";

  await sql`
    insert into fuel_transactions (
      id, user_id, station_id, pump_id, product_code, litres, amount_kobo,
      payment_method, rewards_applied, points_earned, status, risk_score,
      fleet_vehicle_id, idempotency_key
    ) values (
      ${id}, ${userId}, ${data.station_id}, ${data.pump_id}, ${data.product_code},
      ${data.litres}, ${quote.amount_kobo}, ${data.payment_method}, ${rewardsApplied},
      ${holdRewards ? 0 : quote.earn.total}, ${status}, ${risk},
      ${data.fleet_vehicle_id ?? null}, ${key}
    )
  `;

  await sql`
    insert into payments (transaction_id, user_id, method, amount_kobo, status, provider_ref)
    values (${id}, ${userId}, ${data.payment_method}, ${due}, 'confirmed', ${data.provider_ref ?? (due === 0 ? "LEDGER" : "INTERNAL")})
  `;

  if (data.payment_method === "wallet" || data.payment_method === "mixed") {
    const deduct = Math.min(due, credit);
    await sql`
      update wallets set fuel_credit_kobo = fuel_credit_kobo - ${deduct}
      where user_id = ${userId}
    `;
  }

  if (rewardsApplied > 0) {
    await creditPoints(sql, {
      userId,
      type: "REWARD_REDEEMED",
      points: -rewardsApplied,
      description: `Applied to ${id}`,
      refType: "fuel",
      refId: id,
    });
  }

  if (!holdRewards && quote.earn.points > 0) {
    await creditPoints(sql, {
      userId,
      type: "REWARD_EARNED",
      points: quote.earn.points,
      description: `${quote.station.name} · ${data.product_code}`,
      refType: "fuel",
      refId: id,
    });
  }
  if (!holdRewards && quote.earn.bonus > 0) {
    await creditPoints(sql, {
      userId,
      type: "FIRST_FILL",
      points: quote.earn.bonus,
      description: "First fill bonus",
      refType: "fuel",
      refId: id,
    });
  }

  const inviter = await sql<{ referred_by: string | null }>`
    select referred_by from profiles where user_id = ${userId}
  `;
  const fills = await sql<{ n: number }>`
    select count(*)::int as n from fuel_transactions
    where user_id = ${userId} and status in ('paid','held')
  `;
  if (!holdRewards && inviter[0]?.referred_by && fills[0]?.n === 1) {
    const rules = await loadRules(sql);
    const ref = rules.find((r) => r.code === "referral" && r.active);
    const bonus = ref?.bonus_points ?? 500;
    await creditPoints(sql, {
      userId: inviter[0].referred_by,
      type: "REFERRAL_BONUS",
      points: bonus,
      description: "Referred customer first fill",
      refType: "referral",
      refId: userId,
    });
  }

  if (holdRewards) {
    await sql`
      insert into fraud_events (user_id, transaction_id, reason, score)
      values (${userId}, ${id}, ${"Rewards held for review"}, ${risk})
    `;
    await notify(
      sql,
      userId,
      "Fill recorded · rewards held",
      `${id} is paid. Rewards are on hold while risk ${risk}/100 is reviewed.`,
      "risk",
    );
  } else {
    await notify(
      sql,
      userId,
      `+${quote.earn.total} TOPASU`,
      `Fill at ${quote.station.name} earned ${quote.earn.total} points.`,
      "reward",
    );
  }

  return {
    transaction_id: id,
    status,
    points_earned: holdRewards ? 0 : quote.earn.total,
    risk,
    amount_kobo: quote.amount_kobo,
    notes: quote.earn.notes,
    duplicate: false as const,
  };
}

async function loadFleet(sql: Sql, userId: string): Promise<FleetSnapshot> {
  let fleet = await sql<{ id: string; company_name: string }>`
    select id, company_name from fleet_accounts where owner_user_id = ${userId}
  `;
  if (!fleet[0]) {
    const id = makeFleetId(userId);
    await sql`
      insert into fleet_accounts (id, owner_user_id, company_name)
      values (${id}, ${userId}, ${"My fleet"})
    `;
    fleet = [{ id, company_name: "My fleet" }];
  }
  const vehicles = await sql<{
    id: string;
    plate: string;
    label: string;
    monthly_limit_kobo: number;
    driver_name: string | null;
  }>`
    select id, plate, label, monthly_limit_kobo, driver_name
    from fleet_vehicles where owner_user_id = ${userId}
    order by created_at
  `;
  const spentRows = await sql<{ fleet_vehicle_id: string; s: number }>`
    select fleet_vehicle_id, coalesce(sum(amount_kobo),0)::int as s
    from fuel_transactions
    where user_id = ${userId}
      and fleet_vehicle_id is not null
      and status = 'paid'
      and date_trunc('month', created_at) = date_trunc('month', now())
    group by fleet_vehicle_id
  `;
  const spentMap = new Map(spentRows.map((r) => [r.fleet_vehicle_id, r.s]));
  return {
    id: fleet[0].id,
    company_name: fleet[0].company_name,
    vehicles: vehicles.map((v) => ({
      ...v,
      spent_kobo: spentMap.get(v.id) ?? 0,
    })),
  };
}

export const publicCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const sql = await getSql();
  const stations = await loadStations(sql);
  const products = await sql<FuelProduct>`select code, name, unit, price_kobo from fuel_products order by code`;
  return { stations, products };
});

export const bootstrapAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await ensureAccount(sql, context.userId, null);
    return { ok: true as const };
  });

export const getWallet = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await ensureAccount(sql, context.userId, null);
    return loadWallet(sql, context.userId);
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      display_name: z.string().trim().max(80).optional(),
      phone: z.string().trim().max(24).optional(),
      pin_set: z.boolean().optional(),
      kyc_submit: z.boolean().optional(),
      referral_code: z.string().trim().max(16).optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await ensureAccount(sql, context.userId, data.display_name ?? null);
    if (data.display_name !== undefined) {
      await sql`update profiles set display_name = ${data.display_name} where user_id = ${context.userId}`;
    }
    if (data.phone !== undefined) {
      await sql`update profiles set phone = ${data.phone} where user_id = ${context.userId}`;
    }
    if (data.pin_set) {
      await sql`update profiles set pin_set = true where user_id = ${context.userId}`;
    }
    if (data.kyc_submit) {
      await sql`update profiles set kyc_status = 'verified' where user_id = ${context.userId}`;
    }
    if (data.referral_code) {
      const me = await sql<{ referred_by: string | null; referral_code: string }>`
        select referred_by, referral_code from profiles where user_id = ${context.userId}
      `;
      if (!me[0]?.referred_by && me[0]?.referral_code !== data.referral_code) {
        const inviter = await sql<{ user_id: string }>`
          select user_id from profiles where referral_code = ${data.referral_code}
        `;
        if (inviter[0] && inviter[0].user_id !== context.userId) {
          await sql`update profiles set referred_by = ${inviter[0].user_id} where user_id = ${context.userId}`;
        }
      }
    }
    return { ok: true as const };
  });

export const listStations = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async () => {
    const sql = await getSql();
    return loadStations(sql);
  });

export const listProducts = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async () => {
    const sql = await getSql();
    return sql<FuelProduct>`select code, name, unit, price_kobo from fuel_products order by code`;
  });

export const getHome = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await ensureAccount(sql, context.userId, null);
    const wallet = await loadWallet(sql, context.userId);
    const stations = await loadStations(sql);
    const products = await sql<FuelProduct>`select code, name, unit, price_kobo from fuel_products order by code`;
    const recent = await sql<FuelTx>`
      select t.id, t.station_id, s.name as station_name, s.area as station_area,
             t.pump_id, p.pump_number, t.product_code, t.litres::text as litres,
             t.amount_kobo, t.payment_method, t.rewards_applied, t.points_earned,
             t.status, t.risk_score, t.fleet_vehicle_id, t.created_at::text as created_at
      from fuel_transactions t
      join stations s on s.id = t.station_id
      join pumps p on p.id = t.pump_id
      where t.user_id = ${context.userId}
      order by t.created_at desc
      limit 6
    `;
    const notes = await sql<{
      id: number;
      title: string;
      body: string;
      kind: string;
      read: boolean;
      created_at: string;
    }>`
      select id, title, body, kind, read, created_at::text as created_at
      from notifications
      where user_id = ${context.userId}
      order by created_at desc
      limit 8
    `;
    const rules = await loadRules(sql);
    return { wallet, stations, products, recent, notes, rules };
  });

const quoteSchema = z.object({
  station_id: z.string(),
  pump_id: z.string(),
  product_code: z.string(),
  litres: z.number().positive().max(500),
  fleet_vehicle_id: z.string().optional(),
});

export const quoteFuel = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(quoteSchema)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    return buildQuote(sql, context.userId, data);
  });

const paySchema = quoteSchema.extend({
  payment_method: z.enum(["bank", "card", "wallet", "rewards", "mixed"]),
  rewards_to_apply: z.number().int().min(0).optional(),
  idempotency_key: z.string().min(8).optional(),
});

export const payFuel = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(paySchema)
  .handler(async ({ context, data }) => {
    if (data.payment_method === "card" || data.payment_method === "bank") {
      throw new Error("Card and bank transfer settle on Paystack.");
    }
    const sql = await getSql();
    return executePay(sql, context.userId, data);
  });

export const paymentConfig = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async () => {
    const { paystackReady } = await import("./paystack.server");
    return { paystack: paystackReady() };
  });

const checkoutSchema = z.object({
  station_id: z.string().optional(),
  pump_id: z.string().optional(),
  product_code: z.string().optional(),
  litres: z.number().positive().max(500).optional(),
  fleet_vehicle_id: z.string().optional(),
  ticket_code: z.string().min(4).optional(),
  payment_method: z.enum(["bank", "card", "wallet", "rewards", "mixed"]),
  rewards_to_apply: z.number().int().min(0).optional(),
  idempotency_key: z.string().min(8).optional(),
});

async function publicOrigin() {
  const { getRequest } = await import("@tanstack/react-start/server");
  const req = getRequest();
  const forwardedHost = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!forwardedHost) return new URL(req.url).origin;
  const host = forwardedHost.split(",")[0].trim();
  const protoHeader = req.headers.get("x-forwarded-proto");
  const proto =
    protoHeader?.split(",")[0].trim() ||
    (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function settlePaystackReference(reference: string, expectedUserId?: string) {
  const sql = await getSql();
  const { verifyPaystack, refundPaystack } = await import("./paystack.server");
  const rows = await sql<{
    reference: string;
    user_id: string;
    station_id: string;
    pump_id: string;
    product_code: string;
    litres: string;
    amount_kobo: number;
    due_kobo: number;
    payment_method: "bank" | "card" | "wallet" | "rewards" | "mixed";
    rewards_to_apply: number;
    fleet_vehicle_id: string | null;
    ticket_id: string | null;
    status: string;
    transaction_id: string | null;
  }>`
    select reference, user_id, station_id, pump_id, product_code, litres::text as litres,
           amount_kobo, due_kobo, payment_method, rewards_to_apply, fleet_vehicle_id,
           ticket_id, status, transaction_id
    from payment_intents
    where reference = ${reference}
  `;
  const intent = rows[0];
  if (!intent) throw new Error("Unknown payment");
  if (expectedUserId && intent.user_id !== expectedUserId) {
    throw new Error("This payment belongs to another account");
  }
  if (intent.status === "paid" && intent.transaction_id) {
    return {
      kind: "settled" as const,
      transaction_id: intent.transaction_id,
      status: "paid",
      points_earned: 0,
      risk: 0,
      amount_kobo: intent.amount_kobo,
      duplicate: true as const,
      notes: [] as string[],
    };
  }
  const locked = await sql<{ reference: string }>`
    update payment_intents set status = 'settling'
    where reference = ${reference} and status = 'initialized'
    returning reference
  `;
  if (!locked[0]) {
    const again = await sql<{ status: string; transaction_id: string | null }>`
      select status, transaction_id from payment_intents where reference = ${reference}
    `;
    if (again[0]?.status === "paid" && again[0].transaction_id) {
      return {
        kind: "settled" as const,
        transaction_id: again[0].transaction_id,
        status: "paid",
        points_earned: 0,
        risk: 0,
        amount_kobo: intent.amount_kobo,
        duplicate: true as const,
        notes: [] as string[],
      };
    }
    throw new Error("This payment is already being confirmed");
  }

  const fail = async (message: string) => {
    try {
      await refundPaystack(reference);
    } catch {
      /* charge may not be reversible yet */
    }
    await sql`update payment_intents set status = 'refunded' where reference = ${reference}`;
    if (intent.ticket_id) {
      await sql`
        update merchant_tickets
        set status = 'open', claimed_by = null
        where id = ${intent.ticket_id} and status = 'reserved' and claimed_by = ${intent.user_id}
      `;
    }
    throw new Error(message);
  };

  const verified = await verifyPaystack(reference);
  if (verified.status !== "success" || verified.currency !== "NGN") {
    await sql`
      update payment_intents set status = 'initialized'
      where reference = ${reference} and status = 'settling'
    `;
    throw new Error("Paystack has not confirmed this charge yet");
  }
  if (verified.amount !== intent.due_kobo) {
    await fail("Paid amount did not match the fill. A refund was requested.");
  }
  const quote = await buildQuote(sql, intent.user_id, {
    station_id: intent.station_id,
    pump_id: intent.pump_id,
    product_code: intent.product_code,
    litres: Number(intent.litres),
    fleet_vehicle_id: intent.fleet_vehicle_id ?? undefined,
  });
  const balance = await pointsOf(sql, intent.user_id);
  const { due } = cashDue(quote.amount_kobo, balance, intent.payment_method, intent.rewards_to_apply);
  if (due !== intent.due_kobo) {
    await fail("The fill price changed after checkout. A refund was requested.");
  }

  try {
    const paid = await executePay(sql, intent.user_id, {
      station_id: intent.station_id,
      pump_id: intent.pump_id,
      product_code: intent.product_code,
      litres: Number(intent.litres),
      payment_method: intent.payment_method,
      rewards_to_apply: intent.rewards_to_apply,
      fleet_vehicle_id: intent.fleet_vehicle_id ?? undefined,
      idempotency_key: reference,
      provider_ref: reference,
    });
    await sql`
      update payment_intents
      set status = 'paid', transaction_id = ${paid.transaction_id}
      where reference = ${reference}
    `;
    if (intent.ticket_id) {
      await sql`
        update merchant_tickets
        set status = 'paid', claimed_by = ${intent.user_id}, transaction_id = ${paid.transaction_id}
        where id = ${intent.ticket_id}
      `;
    }
    return { kind: "settled" as const, ...paid };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not record the fill";
    await fail(`${message}. A refund was requested.`);
    throw err;
  }
}

export const checkoutFuel = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(checkoutSchema)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await ensureAccount(sql, context.userId, null);

    let ticketId: string | null = null;
    let stationId = data.station_id;
    let pumpId = data.pump_id;
    let productCode = data.product_code;
    let litres = data.litres;

    if (data.ticket_code) {
      const ticket = await sql<{
        id: string;
        station_id: string;
        pump_id: string;
        product_code: string;
        litres: string | null;
        amount_kobo: number;
        status: string;
        claimed_by: string | null;
      }>`
        select id, station_id, pump_id, product_code, litres::text as litres,
               amount_kobo, status, claimed_by
        from merchant_tickets
        where code = ${data.ticket_code} and status in ('open', 'reserved')
        order by created_at desc
        limit 1
      `;
      if (!ticket[0]) throw new Error("No open pump code matches that scan");
      if (ticket[0].status === "reserved" && ticket[0].claimed_by && ticket[0].claimed_by !== context.userId) {
        throw new Error("Another customer is paying this pump");
      }
      const product = await sql<FuelProduct>`
        select code, name, unit, price_kobo from fuel_products where code = ${ticket[0].product_code}
      `;
      const fromAmount = ticket[0].amount_kobo / (product[0]?.price_kobo || 104500);
      litres =
        ticket[0].litres && Number(ticket[0].litres) > 0
          ? Number(ticket[0].litres)
          : Number(fromAmount.toFixed(2));
      stationId = ticket[0].station_id;
      pumpId = ticket[0].pump_id;
      productCode = ticket[0].product_code;
      ticketId = ticket[0].id;
      const reserved = await sql<{ id: string }>`
        update merchant_tickets
        set status = 'reserved', claimed_by = ${context.userId}
        where id = ${ticketId}
          and (status = 'open' or (status = 'reserved' and claimed_by = ${context.userId}))
        returning id
      `;
      if (!reserved[0]) throw new Error("That pump code is no longer open");
    }

    if (!stationId || !pumpId || !productCode || !litres) {
      throw new Error("Choose a station, pump, and litres");
    }

    const release = async () => {
      if (!ticketId) return;
      await sql`
        update merchant_tickets
        set status = 'open', claimed_by = null
        where id = ${ticketId} and status = 'reserved' and claimed_by = ${context.userId}
      `;
    };

    const quote = await buildQuote(sql, context.userId, {
      station_id: stationId,
      pump_id: pumpId,
      product_code: productCode,
      litres,
      fleet_vehicle_id: data.fleet_vehicle_id,
    });
    const balance = await pointsOf(sql, context.userId);
    const { due } = cashDue(quote.amount_kobo, balance, data.payment_method, data.rewards_to_apply);
    const nairaMethod = data.payment_method === "card" || data.payment_method === "bank";

    if (!nairaMethod || due === 0) {
      try {
        const paid = await executePay(sql, context.userId, {
          station_id: stationId,
          pump_id: pumpId,
          product_code: productCode,
          litres,
          payment_method: due === 0 ? "rewards" : data.payment_method,
          rewards_to_apply: data.rewards_to_apply,
          fleet_vehicle_id: data.fleet_vehicle_id,
          idempotency_key: data.idempotency_key,
          provider_ref: due === 0 ? "POINTS" : "FUEL-CREDIT",
        });
        if (ticketId) {
          await sql`
            update merchant_tickets
            set status = 'paid', claimed_by = ${context.userId}, transaction_id = ${paid.transaction_id}
            where id = ${ticketId}
          `;
        }
        return { kind: "settled" as const, ...paid };
      } catch (err) {
        await release();
        throw err;
      }
    }

    const { paystackReady, initializePaystack } = await import("./paystack.server");
    if (!paystackReady()) {
      await release();
      throw new Error("Paystack is not connected. Add PAYSTACK_SECRET_KEY to take naira.");
    }
    if (due < 10000) {
      await release();
      throw new Error("Paystack needs at least ₦100. Apply fewer points, or pay with fuel credit.");
    }

    const user = await sql<{ email: string }>`
      select email from "user" where id = ${context.userId}
    `;
    const email = user[0]?.email;
    if (!email) {
      await release();
      throw new Error("This account has no email for Paystack");
    }

    const reference = `TPSU-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    let started: { authorization_url: string; reference: string };
    try {
      const origin = await publicOrigin();
      started = await initializePaystack({
        email,
        amountKobo: due,
        reference,
        callbackUrl: `${origin}/app/buy`,
        channels: data.payment_method === "bank" ? ["bank_transfer"] : ["card"],
        metadata: {
          user_id: context.userId,
          station_id: stationId,
          ticket_id: ticketId ?? "",
        },
      });
    } catch (err) {
      await release();
      throw err;
    }

    await sql`
      insert into payment_intents (
        reference, user_id, station_id, pump_id, product_code, litres, amount_kobo,
        due_kobo, payment_method, rewards_to_apply, fleet_vehicle_id, ticket_id,
        status, authorization_url
      ) values (
        ${started.reference}, ${context.userId}, ${stationId}, ${pumpId}, ${productCode},
        ${litres}, ${quote.amount_kobo}, ${due}, ${data.payment_method},
        ${data.rewards_to_apply ?? 0}, ${data.fleet_vehicle_id ?? null}, ${ticketId},
        'initialized', ${started.authorization_url}
      )
    `;

    return {
      kind: "paystack" as const,
      authorization_url: started.authorization_url,
      reference: started.reference,
      amount_kobo: due,
    };
  });

export const confirmPaystack = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ reference: z.string().min(6) }))
  .handler(async ({ context, data }) => {
    return settlePaystackReference(data.reference, context.userId);
  });

export const listTransactions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    return sql<FuelTx>`
      select t.id, t.station_id, s.name as station_name, s.area as station_area,
             t.pump_id, p.pump_number, t.product_code, t.litres::text as litres,
             t.amount_kobo, t.payment_method, t.rewards_applied, t.points_earned,
             t.status, t.risk_score, t.fleet_vehicle_id, t.created_at::text as created_at
      from fuel_transactions t
      join stations s on s.id = t.station_id
      join pumps p on p.id = t.pump_id
      where t.user_id = ${context.userId}
      order by t.created_at desc
      limit 80
    `;
  });

export const listLedger = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    return sql<LedgerEntry>`
      select id, entry_type, points, description, ref_type, ref_id, created_at::text as created_at
      from reward_ledger
      where user_id = ${context.userId}
      order by created_at desc
      limit 80
    `;
  });

export const redeemPoints = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ points: z.number().int().positive() }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const bal = await pointsOf(sql, context.userId);
    if (data.points > bal) throw new Error("Not enough points");
    const rules = await loadRules(sql);
    const kobo = redemptionKobo(data.points, rules);
    await creditPoints(sql, {
      userId: context.userId,
      type: "REWARD_REDEEMED",
      points: -data.points,
      description: "Redeemed to fuel credit",
      refType: "redeem",
    });
    await sql`
      update wallets set fuel_credit_kobo = fuel_credit_kobo + ${kobo}
      where user_id = ${context.userId}
    `;
    await notify(
      sql,
      context.userId,
      "Fuel credit added",
      `${data.points} points became ₦${(kobo / 100).toLocaleString("en-NG")} fuel credit.`,
      "redeem",
    );
    return { ok: true as const, fuel_credit_kobo: kobo };
  });

export const createTicket = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      station_id: z.string(),
      pump_id: z.string(),
      product_code: z.string(),
      litres: z.number().positive().max(500).optional(),
      amount_kobo: z.number().int().positive(),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const id = makeTxId().replace("TPSU", "TKT");
    const code = makeTicketCode();
    await sql`
      insert into merchant_tickets (
        id, station_id, pump_id, product_code, litres, amount_kobo, code, created_by
      ) values (
        ${id}, ${data.station_id}, ${data.pump_id}, ${data.product_code},
        ${data.litres ?? null}, ${data.amount_kobo}, ${code}, ${context.userId}
      )
    `;
    const station = await sql<{ name: string; pump_number: string }>`
      select s.name, p.pump_number
      from stations s join pumps p on p.station_id = s.id
      where s.id = ${data.station_id} and p.id = ${data.pump_id}
    `;
    return {
      id,
      code,
      station_name: station[0]?.name ?? data.station_id,
      pump_number: station[0]?.pump_number ?? "",
      amount_kobo: data.amount_kobo,
      product_code: data.product_code,
    };
  });

export const listOpenTickets = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async () => {
    const sql = await getSql();
    return sql<MerchantTicket>`
      select t.id, t.station_id, s.name as station_name, t.pump_id, p.pump_number,
             t.product_code, t.litres::text as litres, t.amount_kobo, t.code, t.status,
             t.created_at::text as created_at
      from merchant_tickets t
      join stations s on s.id = t.station_id
      join pumps p on p.id = t.pump_id
      where t.status = 'open' and t.created_at > now() - interval '2 hours'
      order by t.created_at desc
      limit 20
    `;
  });

export const claimTicket = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      code: z.string().min(4),
      payment_method: z.enum(["bank", "card", "wallet", "rewards", "mixed"]),
      rewards_to_apply: z.number().int().min(0).optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    if (data.payment_method === "card" || data.payment_method === "bank") {
      throw new Error("Card and bank transfer settle on Paystack.");
    }
    const sql = await getSql();
    const ticket = await sql<{
      id: string;
      station_id: string;
      pump_id: string;
      product_code: string;
      litres: string | null;
      amount_kobo: number;
      status: string;
    }>`
      select id, station_id, pump_id, product_code, litres::text as litres,
             amount_kobo, status
      from merchant_tickets
      where code = ${data.code} and status = 'open'
      order by created_at desc
      limit 1
    `;
    if (!ticket[0]) throw new Error("No open pump code matches that scan");
    const product = await sql<FuelProduct>`
      select code, name, unit, price_kobo from fuel_products where code = ${ticket[0].product_code}
    `;
    const litres =
      ticket[0].litres && Number(ticket[0].litres) > 0
        ? Number(ticket[0].litres)
        : ticket[0].amount_kobo / (product[0]?.price_kobo || 104500);
    const paid = await executePay(sql, context.userId, {
      station_id: ticket[0].station_id,
      pump_id: ticket[0].pump_id,
      product_code: ticket[0].product_code,
      litres: Number(litres.toFixed(2)),
      payment_method: data.payment_method,
      rewards_to_apply: data.rewards_to_apply,
      idempotency_key: `ticket-${ticket[0].id}-${context.userId}`,
    });
    await sql`
      update merchant_tickets
      set status = 'paid', claimed_by = ${context.userId}, transaction_id = ${paid.transaction_id}
      where id = ${ticket[0].id} and status = 'open'
    `;
    return paid;
  });

export const cancelTicket = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await sql`
      update merchant_tickets set status = 'cancelled'
      where id = ${data.id} and created_by = ${context.userId} and status in ('open', 'reserved')
    `;
    return { ok: true as const };
  });

export const merchantToday = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ station_id: z.string() }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const stationId = data.station_id;
    const live = await sql<{
      sales: number;
      users: number;
      tx: number;
      rewards: number;
    }>`
      select
        coalesce(sum(amount_kobo),0)::int as sales,
        count(distinct user_id)::int as users,
        count(*)::int as tx,
        coalesce(sum(points_earned),0)::int as rewards
      from fuel_transactions
      where station_id = ${stationId}
        and status in ('paid','held')
        and created_at::date = current_date
    `;
    const snap = await sql<{
      sales_kobo: number;
      litres: string;
      tx_count: number;
      rewards_issued: number;
    }>`
      select sales_kobo::int as sales_kobo, litres::text as litres, tx_count, rewards_issued
      from station_daily_stats
      where station_id = ${stationId} and day = current_date
    `;
    const tickets = await sql<MerchantTicket>`
      select t.id, t.station_id, s.name as station_name, t.pump_id, p.pump_number,
             t.product_code, t.litres::text as litres, t.amount_kobo, t.code, t.status,
             t.created_at::text as created_at
      from merchant_tickets t
      join stations s on s.id = t.station_id
      join pumps p on p.id = t.pump_id
      where t.created_by = ${context.userId} and t.station_id = ${stationId}
      order by t.created_at desc
      limit 12
    `;
    const station = await sql<Station>`
      select id, name, area, address, lat, lng, status, partner_tier
      from stations where id = ${stationId}
    `;
    return {
      station: station[0],
      live: live[0],
      snapshot: snap[0],
      tickets,
    };
  });

export const stationOwner = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ station_id: z.string() }))
  .handler(async ({ data }) => {
    const sql = await getSql();
    const series = await sql<{
      day: string;
      sales_kobo: number;
      litres: string;
      tx_count: number;
      rewards_issued: number;
    }>`
      select day::text as day, sales_kobo::int as sales_kobo, litres::text as litres,
             tx_count, rewards_issued
      from station_daily_stats
      where station_id = ${data.station_id}
      order by day
    `;
    const byProduct = await sql<{ product_code: string; sales: number; litres: string }>`
      select product_code, coalesce(sum(amount_kobo),0)::int as sales,
             coalesce(sum(litres),0)::text as litres
      from fuel_transactions
      where station_id = ${data.station_id} and status in ('paid','held')
      group by product_code
    `;
    const station = await sql<Station>`
      select id, name, area, address, lat, lng, status, partner_tier
      from stations where id = ${data.station_id}
    `;
    return { station: station[0], series, byProduct };
  });

export const getFleet = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    return loadFleet(sql, context.userId);
  });

export const saveFleet = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ company_name: z.string().trim().min(2).max(80) }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await loadFleet(sql, context.userId);
    await sql`
      update fleet_accounts set company_name = ${data.company_name}
      where owner_user_id = ${context.userId}
    `;
    return { ok: true as const };
  });

export const addVehicle = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      plate: z.string().trim().min(3).max(16),
      label: z.string().trim().min(2).max(40),
      monthly_limit_kobo: z.number().int().positive(),
      driver_name: z.string().trim().max(60).optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const fleet = await loadFleet(sql, context.userId);
    const id = makeVehicleId();
    await sql`
      insert into fleet_vehicles (
        id, fleet_id, owner_user_id, plate, label, monthly_limit_kobo, driver_name
      ) values (
        ${id}, ${fleet.id}, ${context.userId}, ${data.plate.toUpperCase()}, ${data.label},
        ${data.monthly_limit_kobo}, ${data.driver_name ?? null}
      )
    `;
    return { id };
  });

export const adminOverview = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async () => {
    const sql = await getSql();
    const live = await sql<{
      users: number;
      tx: number;
      volume_kobo: number;
      rewards: number;
      redeemed: number;
    }>`
      select
        (select count(*)::int from profiles) as users,
        (select count(*)::int from fuel_transactions) as tx,
        (select coalesce(sum(amount_kobo),0)::int from fuel_transactions where status in ('paid','held')) as volume_kobo,
        (select coalesce(sum(points),0)::int from reward_ledger where points > 0) as rewards,
        (select coalesce(sum(-points),0)::int from reward_ledger where points < 0) as redeemed
    `;
    const snap = await sql<{
      sales_kobo: number;
      litres: string;
      tx_count: number;
      rewards_issued: number;
    }>`
      select coalesce(sum(sales_kobo),0)::int as sales_kobo,
             coalesce(sum(litres),0)::text as litres,
             coalesce(sum(tx_count),0)::int as tx_count,
             coalesce(sum(rewards_issued),0)::int as rewards_issued
      from station_daily_stats
      where day >= current_date - 13
    `;
    const stations = await sql<{ n: number }>`select count(*)::int as n from stations`;
    const fraud = await sql<{
      id: number;
      reason: string;
      score: number;
      status: string;
      transaction_id: string | null;
      created_at: string;
    }>`
      select id, reason, score, status, transaction_id, created_at::text as created_at
      from fraud_events
      order by created_at desc
      limit 12
    `;
    const series = await sql<{ day: string; sales_kobo: number; tx_count: number }>`
      select day::text as day, sum(sales_kobo)::int as sales_kobo, sum(tx_count)::int as tx_count
      from station_daily_stats
      group by day
      order by day
    `;
    const rules = await loadRules(sql);
    const token = await sql<{ status: string; notes: string | null }>`
      select status, notes from token_ops order by id desc limit 1
    `;
    return {
      live: live[0],
      snapshot: snap[0],
      stations: stations[0]?.n ?? 0,
      fraud,
      series,
      rules,
      token: token[0],
    };
  });

export const updateRule = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      code: z.string(),
      active: z.boolean().optional(),
      naira_per_point: z.number().int().positive().optional(),
      multiplier: z.number().positive().optional(),
      bonus_points: z.number().int().min(0).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const sql = await getSql();
    if (data.active !== undefined) {
      await sql`update reward_rules set active = ${data.active} where code = ${data.code}`;
    }
    if (data.naira_per_point !== undefined) {
      await sql`update reward_rules set naira_per_point = ${data.naira_per_point} where code = ${data.code}`;
    }
    if (data.multiplier !== undefined) {
      await sql`update reward_rules set multiplier = ${data.multiplier} where code = ${data.code}`;
    }
    if (data.bonus_points !== undefined) {
      await sql`update reward_rules set bonus_points = ${data.bonus_points} where code = ${data.code}`;
    }
    return { ok: true as const };
  });

export const listRules = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async () => {
    const sql = await getSql();
    return loadRules(sql);
  });
