import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { adminOverview, updateRule } from "@/lib/topasu/api";
import { formatNaira, formatPoints, shortDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/control/")({ component: ControlCenter });

function ControlCenter() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin"], queryFn: () => adminOverview() });
  const toggle = useMutation({
    mutationFn: (code: string) => {
      const rule = q.data?.rules.find((r) => r.code === code);
      return updateRule({ data: { code, active: !rule?.active } });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success("Rule updated");
    },
  });

  const d = q.data;
  const series = (d?.series ?? []).map((r) => ({
    day: r.day.slice(5),
    sales: r.sales_kobo / 100,
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Control center</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">Command the corridor.</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metric label="Live users" value={String(d?.live.users ?? 0)} hint="Signed-in wallets" />
        <Metric label="Stations" value={String(d?.stations ?? 0)} hint="Partner yards" />
        <Metric
          label="Corridor volume"
          value={formatNaira(d?.snapshot.sales_kobo ?? 0)}
          hint="14-day station snapshot"
        />
        <Metric
          label="Live fills"
          value={String(d?.live.tx ?? 0)}
          hint={formatNaira(d?.live.volume_kobo ?? 0)}
        />
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="rewards">Rewards</TabsTrigger>
          <TabsTrigger value="compliance">Compliance</TabsTrigger>
          <TabsTrigger value="token">Token · Phase 2</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardContent className="h-64 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <CartesianGrid stroke="rgba(241,239,230,0.08)" vertical={false} />
                  <XAxis dataKey="day" stroke="#9b9a91" fontSize={11} />
                  <YAxis stroke="#9b9a91" fontSize={11} />
                  <Tooltip contentStyle={{ background: "#151613", border: "1px solid #2a2c26" }} />
                  <Area type="monotone" dataKey="sales" stroke="#e7e2d6" fill="rgba(231,226,214,0.12)" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <div className="grid gap-3 md:grid-cols-3">
            <Metric label="Points issued" value={formatPoints(d?.live.rewards ?? 0)} />
            <Metric label="Points redeemed" value={formatPoints(d?.live.redeemed ?? 0)} />
            <Metric label="Fraud holds" value={String(d?.fraud.length ?? 0)} />
          </div>
          <div>
            <h2 className="mb-3 font-display text-2xl tracking-tight">Fraud queue</h2>
            {(d?.fraud.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground">No holds. Repeat fills on the same pump within 90s will land here.</p>
            ) : (
              <ul className="space-y-2">
                {d!.fraud.map((f) => (
                  <li key={f.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3">
                    <div>
                      <p className="text-sm">{f.reason}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {f.transaction_id} · {shortDate(f.created_at)}
                      </p>
                    </div>
                    <Badge tone="hold">{f.score}/100</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </TabsContent>

        <TabsContent value="rewards" className="space-y-3">
          {(d?.rules ?? []).map((r) => (
            <Card key={r.code}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="font-medium">{r.name}</p>
                  <p className="text-sm text-muted-foreground">{r.notes}</p>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    {r.code} · ₦{r.naira_per_point} · ×{r.multiplier} · +{r.bonus_points}
                  </p>
                </div>
                <Button
                  variant={r.active ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => toggle.mutate(r.code)}
                >
                  {r.active ? "Active" : "Off"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="compliance" className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-6 text-sm leading-relaxed text-muted-foreground">
              <h2 className="font-display text-2xl text-foreground tracking-tight">Why this is not a token launch.</h2>
              <p>
                TOPASU Points are a closed-loop loyalty ledger. They are not offered as an investment,
                are not freely transferable on a public market, and are not redeemable as a
                cryptocurrency.
              </p>
              <p>
                Issuing, transferring, custodying or marketing a digital asset in Nigeria can bring
                SEC virtual-asset categories into scope. This MVP stays on the rewards side of that
                line: naira payments through a simulated PSP, points as merchant-funded discounts,
                and an audit log.
              </p>
              <p>
                CBN payment-system expectations still apply to real money movement: identity,
                rate limits, idempotent charges, and suspicious-activity holds. High-risk fills pay
                the station and freeze rewards.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="token" className="space-y-4">
          <Card>
            <CardContent className="space-y-4 p-6">
              <Badge tone="hold">{d?.token?.status ?? "not_launched"}</Badge>
              <h2 className="font-display text-3xl tracking-tight">TPSU is a later layer.</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {d?.token?.notes}
              </p>
              <ol className="space-y-2 text-sm text-muted-foreground">
                <li>01 · App and ledger (this build)</li>
                <li>02 · Legal / SEC pathway</li>
                <li>03 · Token service behind the API</li>
                <li>04 · Chain adapter (Ethereum or Solana, not both at first)</li>
                <li>05 · Audit, pause, blacklist — only if the structure requires it</li>
              </ol>
              <p className="text-xs text-muted-foreground">
                Mint, burn and transfer stay disabled. The mobile surface never talks to a chain.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        <p className="mt-2 font-display text-2xl tabular tracking-tight">{value}</p>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}
