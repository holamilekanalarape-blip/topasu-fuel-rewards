import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  cancelTicket,
  createTicket,
  listStations,
  merchantToday,
  stationOwner,
} from "@/lib/topasu/api";
import { formatLitres, formatNaira, formatPoints, shortDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QrPlate } from "@/components/topasu/qr-plate";

export const Route = createFileRoute("/station/")({ component: StationDesk });

function StationDesk() {
  const stations = useQuery({ queryKey: ["stations"], queryFn: () => listStations() });
  const [stationId, setStationId] = useState("ST-0001");
  const station = stations.data?.find((s) => s.id === stationId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Station desk</p>
          <h1 className="mt-1 font-display text-4xl tracking-tight">Yard console.</h1>
        </div>
        <select
          className="h-11 rounded-md border border-border bg-card px-3 text-sm"
          value={stationId}
          onChange={(e) => setStationId(e.target.value)}
        >
          {(stations.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {s.area}
            </option>
          ))}
        </select>
      </div>
      <Tabs defaultValue="attendant">
        <TabsList>
          <TabsTrigger value="attendant">Attendant</TabsTrigger>
          <TabsTrigger value="owner">Owner</TabsTrigger>
        </TabsList>
        <TabsContent value="attendant">
          {station ? <Attendant stationId={stationId} /> : null}
        </TabsContent>
        <TabsContent value="owner">
          <Owner stationId={stationId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Attendant({ stationId }: { stationId: string }) {
  const qc = useQueryClient();
  const today = useQuery({
    queryKey: ["merchant", stationId],
    queryFn: () => merchantToday({ data: { station_id: stationId } }),
  });
  const stations = useQuery({ queryKey: ["stations"], queryFn: () => listStations() });
  const station = stations.data?.find((s) => s.id === stationId);
  const [pumpId, setPumpId] = useState("");
  const [amount, setAmount] = useState("72450");
  const pump = station?.pumps.find((p) => p.id === pumpId) ?? station?.pumps[0];
  const product = pump?.product_code ?? "PMS";
  const amountKobo = Math.round(Number(amount) * 100);
  const litres = useMemo(() => {
    const prices: Record<string, number> = { PMS: 104500, AGO: 128000, DPK: 112000, JET: 145000 };
    return amountKobo / (prices[product] ?? 104500);
  }, [amountKobo, product]);

  const create = useMutation({
    mutationFn: () =>
      createTicket({
        data: {
          station_id: stationId,
          pump_id: pump!.id,
          product_code: product,
          litres: Number(litres.toFixed(2)),
          amount_kobo: amountKobo,
        },
      }),
    onSuccess: (t) => {
      qc.invalidateQueries({ queryKey: ["merchant", stationId] });
      qc.invalidateQueries({ queryKey: ["tickets"] });
      toast.success(`Pump code ${t.code}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cancel = useMutation({
    mutationFn: (id: string) => cancelTicket({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["merchant", stationId] }),
  });

  const live = today.data?.live;
  const snap = today.data?.snapshot;
  const lastTicket = today.data?.tickets[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="Today sales" value={formatNaira((live?.sales ?? 0) + (snap?.sales_kobo ?? 0))} />
          <Metric label="TOPASU users" value={String(live?.users ?? 0)} />
          <Metric label="Transactions" value={String((live?.tx ?? 0) + (snap?.tx_count ?? 0))} />
          <Metric label="Rewards issued" value={formatPoints((live?.rewards ?? 0) + (snap?.rewards_issued ?? 0))} />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Pump</Label>
            <div className="grid grid-cols-3 gap-2">
              {(station?.pumps ?? []).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPumpId(p.id)}
                  className={`min-h-14 rounded-lg border text-sm ${
                    pump?.id === p.id ? "border-primary bg-secondary" : "border-border bg-card"
                  }`}
                >
                  {p.pump_number}
                  <span className="block text-[11px] text-muted-foreground">{p.product_code}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="amt">Amount (₦)</Label>
            <Input id="amt" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <p className="text-xs text-muted-foreground">{formatLitres(litres.toFixed(2))} estimated</p>
          </div>
        </div>
        <Button
          size="lg"
          disabled={!pump || create.isPending}
          onClick={() => create.mutate()}
        >
          {create.isPending ? "Opening ticket…" : "Create pump ticket"}
        </Button>
        <div>
          <h2 className="mb-3 font-display text-2xl tracking-tight">Tickets</h2>
          <ul className="space-y-2">
            {(today.data?.tickets ?? []).map((t) => (
              <li key={t.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3">
                <div>
                  <p className="font-mono text-sm">{t.code}</p>
                  <p className="text-xs text-muted-foreground">
                    Pump {t.pump_number} · {t.product_code} · {shortDate(t.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={t.status === "open" ? "sage" : "muted"}>{t.status}</Badge>
                  {t.status === "open" ? (
                    <Button size="sm" variant="outline" onClick={() => cancel.mutate(t.id)}>
                      Cancel
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-6">
          {lastTicket && lastTicket.status === "open" ? (
            <>
              <QrPlate
                payload={`TOPASU:${lastTicket.station_id}:${lastTicket.pump_number}:${lastTicket.code}`}
                caption={`PUMP ${lastTicket.pump_number}`}
              />
              <p className="font-mono text-2xl tracking-[0.28em]">{lastTicket.code}</p>
              <p className="text-center text-xs text-muted-foreground">
                Customer scans or types this code. Amount {formatNaira(lastTicket.amount_kobo)}.
              </p>
            </>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Create a ticket to print a pump plate.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Owner({ stationId }: { stationId: string }) {
  const q = useQuery({
    queryKey: ["owner", stationId],
    queryFn: () => stationOwner({ data: { station_id: stationId } }),
  });
  const series = (q.data?.series ?? []).map((r) => ({
    day: r.day.slice(5),
    sales: r.sales_kobo / 100,
    tx: r.tx_count,
  }));
  return (
    <div className="space-y-5">
      <h2 className="font-display text-2xl tracking-tight">
        {q.data?.station?.name} · {q.data?.station?.area}
      </h2>
      <Card>
        <CardContent className="h-64 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series}>
              <CartesianGrid stroke="rgba(241,239,230,0.08)" vertical={false} />
              <XAxis dataKey="day" stroke="#9b9a91" fontSize={11} />
              <YAxis stroke="#9b9a91" fontSize={11} />
              <Tooltip
                contentStyle={{ background: "#151613", border: "1px solid #2a2c26" }}
                formatter={(v: number) => formatNaira(v * 100)}
              />
              <Area type="monotone" dataKey="sales" stroke="#7d9b7a" fill="rgba(125,155,122,0.2)" />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <div className="grid gap-3 md:grid-cols-4">
        {(q.data?.byProduct.length ? q.data.byProduct : [
          { product_code: "PMS", sales: 0, litres: "0" },
          { product_code: "AGO", sales: 0, litres: "0" },
        ]).map((p) => (
          <Card key={p.product_code}>
            <CardContent className="p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">{p.product_code}</p>
              <p className="mt-2 font-display text-2xl tabular">{formatNaira(p.sales)}</p>
              <p className="text-xs text-muted-foreground">{formatLitres(p.litres)} live</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        <p className="mt-2 font-display text-xl tabular tracking-tight">{value}</p>
      </CardContent>
    </Card>
  );
}
