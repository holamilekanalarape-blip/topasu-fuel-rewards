import { createHmac, timingSafeEqual } from "node:crypto";

export function paystackSecret() {
  return process.env.PAYSTACK_SECRET_KEY?.trim() || "";
}

export function paystackReady() {
  return paystackSecret().length > 0;
}

function authHeaders() {
  return {
    Authorization: `Bearer ${paystackSecret()}`,
    "Content-Type": "application/json",
  };
}

export async function initializePaystack(args: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  channels: Array<"card" | "bank_transfer">;
  metadata: Record<string, string>;
}) {
  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      email: args.email,
      amount: args.amountKobo,
      currency: "NGN",
      reference: args.reference,
      callback_url: args.callbackUrl,
      channels: args.channels,
      metadata: args.metadata,
    }),
  });
  const body = (await res.json()) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };
  if (!body.status || !body.data?.authorization_url) {
    throw new Error(body.message || "Paystack rejected the charge");
  }
  return {
    authorization_url: body.data.authorization_url,
    reference: body.data.reference || args.reference,
  };
}

export async function verifyPaystack(reference: string) {
  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    { headers: authHeaders() },
  );
  const body = (await res.json()) as {
    status?: boolean;
    message?: string;
    data?: {
      status?: string;
      amount?: number;
      currency?: string;
      reference?: string;
      metadata?: { user_id?: string };
    };
  };
  if (!body.status || !body.data) {
    throw new Error(body.message || "Paystack could not verify this payment");
  }
  return body.data;
}

export async function refundPaystack(reference: string) {
  const res = await fetch("https://api.paystack.co/refund", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ transaction: reference }),
  });
  const body = (await res.json()) as { status?: boolean; message?: string };
  if (!body.status) {
    throw new Error(body.message || "Paystack refund failed");
  }
}

export function paystackSignatureOk(raw: string, signature: string) {
  const secret = paystackSecret();
  if (!secret || !signature) return false;
  const hash = createHmac("sha512", secret).update(raw).digest("hex");
  const a = Buffer.from(hash);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
