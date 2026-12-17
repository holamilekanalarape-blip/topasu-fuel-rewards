import type { RewardRule } from "./types";

export function isWeekend(d = new Date()) {
  const day = d.getDay();
  return day === 0 || day === 6;
}

export function computeEarn(args: {
  amountKobo: number;
  rules: RewardRule[];
  firstPurchase: boolean;
  fleet: boolean;
  at?: Date;
}) {
  const at = args.at ?? new Date();
  const standard = args.rules.find((r) => r.code === "standard" && r.active);
  const nairaPerPoint = standard?.naira_per_point ?? 100;
  const amountNaira = args.amountKobo / 100;
  let points = Math.floor(amountNaira / nairaPerPoint);
  let multiplier = 1;
  const notes: string[] = [`₦${nairaPerPoint} → 1 point`];

  if (isWeekend(at)) {
    const weekend = args.rules.find((r) => r.code === "weekend" && r.active);
    if (weekend) {
      multiplier *= Number(weekend.multiplier) || 2;
      notes.push("Weekend 2×");
    }
  }

  if (args.fleet) {
    const fleet = args.rules.find((r) => r.code === "fleet" && r.active);
    if (fleet) {
      multiplier *= Number(fleet.multiplier) || 1.25;
      notes.push("Fleet 1.25×");
    }
  }

  points = Math.floor(points * multiplier);

  let bonus = 0;
  if (args.firstPurchase) {
    const first = args.rules.find((r) => r.code === "first_purchase" && r.active);
    if (first) {
      bonus += first.bonus_points;
      notes.push(`First fill +${first.bonus_points}`);
    }
  }

  return { points, bonus, total: points + bonus, notes, nairaPerPoint };
}

export function redemptionKobo(points: number, rules: RewardRule[]) {
  const rule = argsSafe(rules);
  const nairaPerPoint = rule?.naira_per_point ?? 1;
  return points * nairaPerPoint * 100;
}

function argsSafe(rules: RewardRule[]) {
  return rules.find((r) => r.code === "redemption" && r.active);
}

export function scoreRisk(args: {
  amountKobo: number;
  litres: number;
  priceKobo: number;
  secondsSinceSamePump: number | null;
  farFromStation: boolean;
}) {
  let score = 8;
  const expected = Math.round(args.litres * args.priceKobo);
  const drift = Math.abs(expected - args.amountKobo);
  if (drift > 20000) score += 45;
  else if (drift > 5000) score += 18;
  if (args.secondsSinceSamePump !== null && args.secondsSinceSamePump < 90) score += 38;
  if (args.amountKobo > 50_000_000) score += 22;
  if (args.farFromStation) score += 25;
  if (args.litres > 200) score += 12;
  return Math.min(99, score);
}
