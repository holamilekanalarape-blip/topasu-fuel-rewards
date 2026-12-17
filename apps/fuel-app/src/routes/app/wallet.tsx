import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getWallet, listLedger } from "@/lib/topasu/api";
import { ENTRY_LABEL } from "@/lib/topasu/types";
import { formatNaira, formatPoints, shortDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/app/wallet")({ component: WalletPage });

function WalletPage() {
  const wallet = useQuery({ queryKey: ["wallet"], queryFn: () => getWallet() });
  const ledger = useQuery({ queryKey: ["ledger"], queryFn: () => listLedger() });
  const w = wallet.data;

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Wallet</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">Two balances.</h1>
      </div>
      <div className="grid gap-3">
        <Card>
          <CardContent className="p-6">
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">TOPASU points</p>
            <p className="mt-2 font-display text-5xl tabular tracking-tight">{formatPoints(w?.points ?? 0)}</p>
            <p className="mt-3 text-sm text-muted-foreground">
              Closed-loop loyalty. Sum of the ledger below — not a cryptocurrency.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Fuel credit</p>
            <p className="mt-2 font-display text-4xl tabular tracking-tight">
              {formatNaira(w?.fuel_credit_kobo ?? 0)}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">Naira already redeemed, ready for the next fill.</p>
          </CardContent>
        </Card>
      </div>
      <Button asChild className="w-full" size="lg">
        <Link to="/app/redeem">Redeem points to credit</Link>
      </Button>
      <div>
        <h2 className="mb-3 font-display text-2xl tracking-tight">Ledger</h2>
        <ul className="space-y-2">
          {(ledger.data ?? []).map((e) => (
            <li key={e.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3">
              <div>
                <p className="text-sm">{ENTRY_LABEL[e.entry_type] ?? e.entry_type}</p>
                <p className="text-xs text-muted-foreground">
                  {e.description} · {shortDate(e.created_at)}
                </p>
              </div>
              <Badge tone={e.points >= 0 ? "sage" : "hold"}>
                {e.points >= 0 ? "+" : ""}
                {e.points}
              </Badge>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
