import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { claimTicket, listOpenTickets, listStations } from "@/lib/topasu/api";
import { formatNaira } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { QrPlate } from "@/components/topasu/qr-plate";

export const Route = createFileRoute("/app/scan")({ component: ScanPage });

function ScanPage() {
  const qc = useQueryClient();
  const tickets = useQuery({ queryKey: ["tickets"], queryFn: () => listOpenTickets() });
  const stations = useQuery({ queryKey: ["stations"], queryFn: () => listStations() });
  const [code, setCode] = useState("");
  const [method, setMethod] = useState<"card" | "bank" | "wallet" | "rewards">("card");

  const claim = useMutation({
    mutationFn: (c: string) =>
      claimTicket({ data: { code: c, payment_method: method } }),
    onSuccess: (res) => {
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

  const sample = stations.data?.[0];
  const pump = sample?.pumps[0];

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Scan</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">Read the pump plate.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Camera capture is optional here. Enter the six-digit code from the attendant, or pick a live ticket.
        </p>
      </div>

      {sample && pump ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-6">
            <QrPlate
              payload={`TOPASU:${sample.id}:${pump.pump_number}`}
              caption={`${sample.id} · PUMP ${pump.pump_number}`}
            />
            <p className="text-center text-xs text-muted-foreground">
              Sample plate · {sample.name}. Live tickets are created from the Station desk.
            </p>
          </CardContent>
        </Card>
      ) : null}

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

      <Button
        className="w-full"
        size="lg"
        disabled={code.length < 6 || claim.isPending}
        onClick={() => claim.mutate(code)}
      >
        {claim.isPending ? "Paying…" : "Pay this pump"}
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
                  onClick={() => {
                    setCode(t.code);
                    claim.mutate(t.code);
                  }}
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
            No open tickets. Open the Station desk, create a fill, then return here.
          </p>
        )}
      </div>
    </div>
  );
}
