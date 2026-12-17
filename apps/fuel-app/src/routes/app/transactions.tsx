import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { listTransactions } from "@/lib/topasu/api";
import { formatLitres, formatNaira, shortDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/app/transactions")({ component: TxPage });

function TxPage() {
  const q = useQuery({ queryKey: ["tx"], queryFn: () => listTransactions() });
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">History</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">Fills.</h1>
      </div>
      <ul className="space-y-2">
        {(q.data ?? []).map((tx) => (
          <li key={tx.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] text-muted-foreground">{tx.id}</p>
                <p className="mt-1 text-sm">
                  {tx.station_name} · Pump {tx.pump_number}
                </p>
                <p className="text-xs text-muted-foreground">
                  {tx.product_code} · {formatLitres(tx.litres)} · {tx.payment_method} · {shortDate(tx.created_at)}
                </p>
              </div>
              <div className="text-right">
                <p className="tabular text-sm">{formatNaira(tx.amount_kobo)}</p>
                <Badge tone={tx.status === "held" ? "hold" : "sage"}>{tx.status}</Badge>
              </div>
            </div>
          </li>
        ))}
        {q.data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">No fills on this account yet.</p>
        ) : null}
      </ul>
    </div>
  );
}
