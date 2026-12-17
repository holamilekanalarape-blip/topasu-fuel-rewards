import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getHome } from "@/lib/topasu/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/app/earn")({ component: EarnPage });

function EarnPage() {
  const home = useQuery({ queryKey: ["home"], queryFn: () => getHome() });
  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Earn</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">How points are made.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Rules live in Control. This desk only reads them — nobody can mint points from the customer app.
        </p>
      </div>
      <ul className="space-y-3">
        {(home.data?.rules ?? []).map((r) => (
          <li key={r.code}>
            <Card>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-2xl tracking-tight">{r.name}</h2>
                  <Badge tone={r.active ? "sage" : "muted"}>{r.active ? "Live" : "Off"}</Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{r.notes}</p>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
      <Button asChild className="w-full">
        <Link to="/app/buy">Make a fill</Link>
      </Button>
    </div>
  );
}
