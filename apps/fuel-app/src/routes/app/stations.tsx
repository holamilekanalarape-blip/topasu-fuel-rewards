import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listStations } from "@/lib/topasu/api";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CorridorMap } from "@/components/topasu/corridor-map";

export const Route = createFileRoute("/app/stations")({ component: StationsPage });

function StationsPage() {
  const q = useQuery({ queryKey: ["stations"], queryFn: () => listStations() });
  const [qtext, setQtext] = useState("");
  const [active, setActive] = useState<string | undefined>("ST-0001");
  const rows = (q.data ?? []).filter((s) => {
    const hay = `${s.name} ${s.area} ${s.address}`.toLowerCase();
    return hay.includes(qtext.toLowerCase());
  });

  return (
    <div className="space-y-5 px-4 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Stations</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">Find a yard.</h1>
      </div>
      <CorridorMap stations={q.data ?? []} activeId={active} onSelect={setActive} />
      <Input
        placeholder="Search Ikorodu, Ketu, Apapa…"
        value={qtext}
        onChange={(e) => setQtext(e.target.value)}
      />
      <ul className="space-y-2">
        {rows.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => setActive(s.id)}
              className={`w-full rounded-xl border p-4 text-left ${
                active === s.id ? "border-primary bg-card" : "border-border bg-card"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {s.area} · {s.address}
                  </p>
                </div>
                <Badge tone={s.partner_tier === "flagship" ? "sage" : "muted"}>{s.partner_tier}</Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {s.pumps.map((p) => (
                  <Badge key={p.id} tone="paper">
                    {p.pump_number} {p.product_code}
                  </Badge>
                ))}
              </div>
              <Link
                to="/app/buy"
                className="mt-3 inline-block text-sm text-primary"
              >
                Buy at this station
              </Link>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
