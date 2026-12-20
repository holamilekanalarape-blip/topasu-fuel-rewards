import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { checkoutFuel, listOpenTickets, paymentConfig } from "@/lib/topasu/api";
import { makeIdempotencyKey } from "@/lib/topasu/ids";
import { formatNaira } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PumpScanner } from "@/components/topasu/pump-scanner";

export const Route = createFileRoute("/app/scan")({ component: ScanPage });

function ScanPage() {
  const qc = useQueryClient();
  const tickets = useQuery({ queryKey: ["tickets"], queryFn: () => listOpenTickets() });
  const psp = useQuery({ queryKey: ["psp"], queryFn: () => paymentConfig() });
  const [code, setCode] = useState("");
  const [method, setMethod] = useState<"card" | "bank" | "wallet" | "rewards">("card");
  const naira = method === "card" || method === "bank";

  const claim = useMutation({
    mutationFn: (c: string) =>
      checkoutFuel({
        data: {
          ticket_code: c,
          payment_method: method,
          idempotency_key: makeIdempotencyKey(),
        },
      }),
    onSuccess: (res) => {
      if (res.kind === "paystack") {
        window.location.assign(res.authorization_url);
        return;
      }
      qc.invalidateQueries();
      toast.success(
        res.status === "held"
          ? `Paid. Rewards held (risk ${res.risk}).`
          : `Paid ${res.transaction_id} · +${res.points_earned} TOPASU`,
      );
      setCode("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Scan</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">Read the pump plate.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Point the camera at the station QR, or type the six-digit code. Card and transfer charge through Paystack.
        </p>
      </div>

      <PumpScanner onCode={(next) => setCode(next)} />

      <div className="space-y-2">
        <Label htmlFor="code">Pump code</Label>
        <Input
          id="code"
          inputMode="numeric"
          maxLength={6}
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          className="font-mono tracking-[0.4em]"
        />
      </div>

      <div className="grid grid-cols-4 gap-2">
        {(["card", "bank", "wallet", "rewards"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMethod(m)}
            className={`min-h-11 rounded-md border text-xs capitalize ${
              method === m ? "border-primary bg-secondary" : "border-border bg-card"
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {naira && psp.data && !psp.data.paystack ? (
        <p className="text-xs text-muted-foreground">
          Paystack is not connected. Set PAYSTACK_SECRET_KEY before taking naira on this pump.
        </p>
      ) : null}

      <Button
        className="w-full"
        size="lg"
        disabled={code.length < 6 || claim.isPending || (naira && psp.data?.paystack === false)}
        onClick={() => claim.mutate(code)}
      >
        {claim.isPending ? "Paying…" : naira ? "Pay with Paystack" : "Pay this pump"}
      </Button>

      <div>
        <h2 className="mb-3 font-display text-2xl tracking-tight">Live pumps</h2>
        {tickets.data?.length ? (
          <ul className="space-y-2">
            {tickets.data.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-lg border border-border bg-card px-4 py-3 text-left"
                  onClick={() => setCode(t.code)}
                >
                  <div>
                    <p className="text-sm">
                      {t.station_name} · Pump {t.pump_number}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">{t.code}</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-sm">{formatNaira(t.amount_kobo)}</p>
                    <Badge tone="sage">{t.product_code}</Badge>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No open tickets. Open the Station desk, create a fill, then scan that plate.
          </p>
        )}
      </div>
    </div>
  );
}
