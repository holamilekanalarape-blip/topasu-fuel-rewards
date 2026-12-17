import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { getFleet, getHome, payFuel, quoteFuel } from "@/lib/topasu/api";
import { makeIdempotencyKey } from "@/lib/topasu/ids";
import { formatLitres, formatNaira } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/app/buy")({ component: BuyFuel });

const METHODS = [
  { id: "card", label: "Card" },
  { id: "bank", label: "Bank transfer" },
  { id: "wallet", label: "Fuel credit" },
  { id: "rewards", label: "TOPASU points" },
] as const;

function BuyFuel() {
  const qc = useQueryClient();
  const home = useQuery({ queryKey: ["home"], queryFn: () => getHome() });
  const fleet = useQuery({ queryKey: ["fleet"], queryFn: () => getFleet() });
  const stations = home.data?.stations ?? [];
  const [stationId, setStationId] = useState("ST-0001");
  const [pumpId, setPumpId] = useState("");
  const [litres, setLitres] = useState("35");
  const [method, setMethod] = useState<(typeof METHODS)[number]["id"]>("card");
  const [vehicleId, setVehicleId] = useState("");
  const [apply, setApply] = useState(0);

  const station = stations.find((s) => s.id === stationId);
  const pumps = station?.pumps ?? [];
  const activePump = pumps.find((p) => p.id === pumpId) ?? pumps[0];
  const product = home.data?.products.find((p) => p.code === activePump?.product_code);

  const quote = useQuery({
    queryKey: ["quote", stationId, activePump?.id, litres, vehicleId],
    enabled: Boolean(activePump && Number(litres) > 0),
    queryFn: () =>
      quoteFuel({
        data: {
          station_id: stationId,
          pump_id: activePump!.id,
          product_code: activePump!.product_code,
          litres: Number(litres),
          fleet_vehicle_id: vehicleId || undefined,
        },
      }),
  });

  const maxApply = useMemo(() => {
    if (!quote.data || !home.data) return 0;
    return Math.min(home.data.wallet.points, Math.floor(quote.data.amount_kobo / 100));
  }, [quote.data, home.data]);

  const pay = useMutation({
    mutationFn: () =>
      payFuel({
        data: {
          station_id: stationId,
          pump_id: activePump!.id,
          product_code: activePump!.product_code,
          litres: Number(litres),
          payment_method: method,
          rewards_to_apply: method === "rewards" ? maxApply : apply,
          fleet_vehicle_id: vehicleId || undefined,
          idempotency_key: makeIdempotencyKey(),
        },
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["home"] });
      qc.invalidateQueries({ queryKey: ["tx"] });
      qc.invalidateQueries({ queryKey: ["ledger"] });
      toast.success(
        res.status === "held"
          ? `Paid ${res.transaction_id}. Rewards held (risk ${res.risk}).`
          : `${res.transaction_id} · +${res.points_earned} TOPASU`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Buy fuel</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">Quote a fill.</h1>
      </div>

      <div className="space-y-2">
        <Label>Station</Label>
        <select
          className="h-11 w-full rounded-md border border-border bg-card px-3 text-sm"
          value={stationId}
          onChange={(e) => {
            setStationId(e.target.value);
            setPumpId("");
          }}
        >
          {stations.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {s.area}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label>Pump</Label>
        <div className="grid grid-cols-4 gap-2">
          {pumps.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPumpId(p.id)}
              className={`min-h-14 rounded-lg border px-2 text-sm ${
                (activePump?.id ?? "") === p.id
                  ? "border-primary bg-secondary"
                  : "border-border bg-card"
              }`}
            >
              {p.pump_number}
              <span className="block text-[11px] text-muted-foreground">{p.product_code}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="litres">Litres</Label>
          <Input
            id="litres"
            type="number"
            min={1}
            max={500}
            value={litres}
            onChange={(e) => setLitres(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>Product</Label>
          <div className="flex h-11 items-center rounded-md border border-border bg-card px-3 text-sm">
            {product ? `${product.code} · ${formatNaira(product.price_kobo)}/L` : "—"}
          </div>
        </div>
      </div>

      {fleet.data?.vehicles.length ? (
        <div className="space-y-2">
          <Label>Fleet vehicle (optional)</Label>
          <select
            className="h-11 w-full rounded-md border border-border bg-card px-3 text-sm"
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
          >
            <option value="">Personal fill</option>
            {fleet.data.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} · {v.plate}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <Card>
        <CardContent className="space-y-3 p-5">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Amount due</p>
              <p className="font-display text-4xl tabular tracking-tight">
                {quote.data ? formatNaira(quote.data.amount_kobo) : "—"}
              </p>
            </div>
            {quote.data ? <Badge tone="sage">+{quote.data.earn.total} pts</Badge> : null}
          </div>
          {quote.data ? (
            <p className="text-xs text-muted-foreground">
              {formatLitres(quote.data.litres)} · {quote.data.earn.notes.join(" · ")}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="space-y-2">
        <Label>Pay with</Label>
        <div className="grid grid-cols-2 gap-2">
          {METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMethod(m.id)}
              className={`min-h-12 rounded-lg border px-3 text-sm ${
                method === m.id ? "border-primary bg-secondary" : "border-border bg-card"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {method === "card" || method === "bank" ? (
        <div className="space-y-2">
          <Label htmlFor="apply">Apply points (optional)</Label>
          <Input
            id="apply"
            type="number"
            min={0}
            max={maxApply}
            value={apply}
            onChange={(e) => setApply(Number(e.target.value))}
          />
        </div>
      ) : null}

      {method === "bank" ? (
        <Card>
          <CardContent className="space-y-1 p-5 font-mono text-sm">
            <p>GTBank · TOPASU FUEL</p>
            <p className="text-lg tracking-[0.12em]">0584739201</p>
            <p className="text-xs text-muted-foreground">Demo virtual account — confirm to simulate settlement.</p>
          </CardContent>
        </Card>
      ) : null}

      <Button
        className="w-full"
        size="lg"
        disabled={!activePump || pay.isPending || !quote.data}
        onClick={() => pay.mutate()}
      >
        {pay.isPending ? "Settling…" : "Confirm payment"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Payments are simulated for this build.{" "}
        <Link to="/app/scan" className="underline">
          Scan a pump instead
        </Link>
      </p>
    </div>
  );
}
