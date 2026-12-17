import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { getWallet, redeemPoints } from "@/lib/topasu/api";
import { formatNaira, formatPoints } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/app/redeem")({ component: RedeemPage });

function RedeemPage() {
  const qc = useQueryClient();
  const wallet = useQuery({ queryKey: ["wallet"], queryFn: () => getWallet() });
  const points = wallet.data?.points ?? 0;
  const [amount, setAmount] = useState("5000");
  const use = Math.min(Number(amount) || 0, points);

  const mutate = useMutation({
    mutationFn: () => redeemPoints({ data: { points: use } }),
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Fuel credit posted to the wallet");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Redeem</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">Turn points into credit.</h1>
      </div>
      <Card>
        <CardContent className="space-y-2 p-6">
          <p className="text-sm text-muted-foreground">{formatPoints(points)} points available</p>
          <p className="font-display text-4xl tabular tracking-tight">{formatNaira(use * 100)}</p>
          <p className="text-xs text-muted-foreground">1 point = ₦1 fuel credit, set in Control.</p>
        </CardContent>
      </Card>
      <div className="space-y-2">
        <Label htmlFor="pts">Points to redeem</Label>
        <Input
          id="pts"
          type="number"
          min={1}
          max={points}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </div>
      <Button className="w-full" size="lg" disabled={use < 1 || mutate.isPending} onClick={() => mutate.mutate()}>
        {mutate.isPending ? "Writing ledger…" : "Redeem"}
      </Button>
    </div>
  );
}
