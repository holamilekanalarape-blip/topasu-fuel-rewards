import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { addVehicle, getFleet, saveFleet } from "@/lib/topasu/api";
import { formatNaira } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/fleet/")({ component: FleetDesk });

function FleetDesk() {
  const qc = useQueryClient();
  const fleet = useQuery({ queryKey: ["fleet"], queryFn: () => getFleet() });
  const [company, setCompany] = useState("");
  const [plate, setPlate] = useState("");
  const [label, setLabel] = useState("");
  const [driver, setDriver] = useState("");
  const [limit, setLimit] = useState("150000");

  const rename = useMutation({
    mutationFn: () => saveFleet({ data: { company_name: company || fleet.data?.company_name || "My fleet" } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fleet"] });
      toast.success("Company saved");
    },
  });

  const add = useMutation({
    mutationFn: () =>
      addVehicle({
        data: {
          plate,
          label: label || plate,
          monthly_limit_kobo: Math.round(Number(limit) * 100),
          driver_name: driver || undefined,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fleet"] });
      setPlate("");
      setLabel("");
      setDriver("");
      toast.success("Vehicle issued a TOPASU Fuel ID");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const f = fleet.data;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Fleet desk</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">{f?.company_name ?? "Fleet"}.</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Cap monthly naira per vehicle. Drivers fill from the customer app with the vehicle tagged — over-limit fills are refused.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          placeholder={f?.company_name ?? "Company name"}
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
        <Button onClick={() => rename.mutate()} disabled={rename.isPending}>
          Save company
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {(f?.vehicles ?? []).map((v) => {
          const pct = v.monthly_limit_kobo ? Math.min(100, (v.spent_kobo / v.monthly_limit_kobo) * 100) : 0;
          return (
            <Card key={v.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] text-muted-foreground">{v.id}</p>
                    <p className="mt-1 text-lg">{v.label}</p>
                    <p className="text-sm text-muted-foreground">
                      {v.plate} · {v.driver_name ?? "Unassigned driver"}
                    </p>
                  </div>
                  <p className="tabular text-sm">
                    {formatNaira(v.spent_kobo)}
                    <span className="text-muted-foreground"> / {formatNaira(v.monthly_limit_kobo)}</span>
                  </p>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full bg-sage" style={{ width: `${pct}%` }} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-2xl tracking-tight">Issue a vehicle</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="plate">Plate</Label>
            <Input id="plate" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} placeholder="LSD-441-IK" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="label">Label</Label>
            <Input id="label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Vehicle 001" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="driver">Driver</Label>
            <Input id="driver" value={driver} onChange={(e) => setDriver(e.target.value)} placeholder="Name" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="limit">Monthly limit (₦)</Label>
            <Input id="limit" type="number" value={limit} onChange={(e) => setLimit(e.target.value)} />
          </div>
        </div>
        <Button className="mt-4" disabled={!plate || add.isPending} onClick={() => add.mutate()}>
          Add vehicle
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Tag a vehicle on{" "}
        <Link to="/app/buy" className="text-primary">
          Buy fuel
        </Link>{" "}
        to post spend against the cap.
      </p>
    </div>
  );
}
