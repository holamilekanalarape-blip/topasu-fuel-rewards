import { ymd } from "@/lib/format";

export function makeTxId() {
  const n = Math.floor(100000 + Math.random() * 900000);
  return `TPSU-${ymd()}-${n}`;
}

export function makeTicketCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function makeReferralCode(userId: string) {
  const raw = userId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const tail = (raw.slice(-4) || "FUEL").padEnd(4, "X").slice(0, 4);
  const n = (userId.length * 17 + 41) % 90;
  return `TPS${tail}${n.toString().padStart(2, "0")}`;
}

export function makeFleetId(userId: string) {
  return `FLT-${userId.slice(0, 8).toUpperCase()}`;
}

export function makeVehicleId() {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `VEH-${n}`;
}

export function makeIdempotencyKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
