import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Fuel, Gift, MapPin, QrCode, Wallet } from "lucide-react";
import { getHome } from "@/lib/topasu/api";
import { formatNaira, formatPoints, shortDate } from "@/lib/format";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CorridorMap } from "@/components/topasu/corridor-map";

export const Route = createFileRoute("/app/")({ component: CustomerHome });

function CustomerHome() {
  const user = useCurrentUser();
  const home = useQuery({ queryKey: ["home"], queryFn: () => getHome() });
  const data = home.data;
  const name = data?.wallet.display_name || user?.displayName || "there";

  if (home.isLoading) {
    return (
      <div className="space-y-4 px-4 py-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }

  if (home.error || !data) {
    return (
      <p className="px-5 py-10 text-sm text-destructive">
        {home.error instanceof Error ? home.error.message : "Could not load wallet"}
      </p>
    );
  }

  return (
    <div className="space-y-8 px-4 py-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Customer desk</p>
          <h1 className="mt-1 font-display text-4xl tracking-tight">Good day, {name.split(" ")[0]}.</h1>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/app/profile">Profile</Link>
        </Button>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="grid gap-6 p-6 md:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Wallet balance</p>
            <p className="mt-2 font-display text-5xl tabular tracking-tight">
              {formatPoints(data.wallet.points)}
              <span className="ml-2 text-lg text-muted-foreground">TOPASU</span>
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              Fuel credit {formatNaira(data.wallet.fuel_credit_kobo)}
            </p>
            {!data.wallet.first_purchase_done ? (
              <Badge tone="sage" className="mt-4">
                First fill still carries +1,000
              </Badge>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Action to="/app/buy" icon={Fuel} label="Buy fuel" />
            <Action to="/app/scan" icon={QrCode} label="Scan QR" />
            <Action to="/app/earn" icon={Gift} label="Earn" />
            <Action to="/app/stations" icon={MapPin} label="Find station" />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-2xl tracking-tight">Recent fills</h2>
            <Link to="/app/transactions" className="text-sm text-muted-foreground hover:text-foreground">
              Full ledger
            </Link>
          </div>
          {data.recent.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-sm text-muted-foreground">
                No fills yet. Buy fuel or scan a pump plate — first paid fill adds 1,000 bonus points.
              </CardContent>
            </Card>
          ) : (
            <ul className="space-y-2">
              {data.recent.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3">
                  <div>
                    <p className="text-sm">{tx.station_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {tx.product_code} · Pump {tx.pump_number} · {shortDate(tx.created_at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-sm">{formatNaira(tx.amount_kobo)}</p>
                    <p className="text-xs text-sage">+{tx.points_earned}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-3">
          <h2 className="font-display text-2xl tracking-tight">Corridor</h2>
          <CorridorMap stations={data.stations} />
          <div className="flex flex-wrap gap-2">
            {data.rules
              .filter((r) => r.active)
              .slice(0, 4)
              .map((r) => (
                <Badge key={r.code} tone="muted">
                  {r.name}
                </Badge>
              ))}
          </div>
        </div>
      </div>

      {data.notes.length ? (
        <div>
          <h2 className="mb-3 font-display text-2xl tracking-tight">Notices</h2>
          <ul className="space-y-2">
            {data.notes.slice(0, 4).map((n) => (
              <li key={n.id} className="rounded-lg border border-border bg-card px-4 py-3">
                <p className="text-sm">{n.title}</p>
                <p className="text-xs text-muted-foreground">{n.body}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function Action({
  to,
  icon: Icon,
  label,
}: {
  to: "/app/buy" | "/app/scan" | "/app/earn" | "/app/stations";
  icon: typeof Fuel;
  label: string;
}) {
  return (
    <Link
      to={to}
      className="flex min-h-20 flex-col justify-between rounded-lg bg-secondary p-3 text-sm hover:bg-border"
    >
      <Icon className="size-4 text-sage" />
      <span className="flex items-center justify-between">
        {label}
        <ArrowUpRight className="size-3.5 text-muted-foreground" />
      </span>
    </Link>
  );
}
