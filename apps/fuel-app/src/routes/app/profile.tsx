import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { getWallet, updateProfile } from "@/lib/topasu/api";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/app/profile")({ component: ProfilePage });

function ProfilePage() {
  const user = useCurrentUser();
  const qc = useQueryClient();
  const wallet = useQuery({ queryKey: ["wallet"], queryFn: () => getWallet() });
  const w = wallet.data;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [ref, setRef] = useState("");

  const save = useMutation({
    mutationFn: () =>
      updateProfile({
        data: {
          display_name: name || w?.display_name || undefined,
          phone: phone || w?.phone || undefined,
          referral_code: ref || undefined,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wallet"] });
      qc.invalidateQueries({ queryKey: ["home"] });
      toast.success("Profile saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const kyc = useMutation({
    mutationFn: () => updateProfile({ data: { kyc_submit: true } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wallet"] });
      toast.success("Identity marked verified for this preview");
    },
  });

  const pin = useMutation({
    mutationFn: () => updateProfile({ data: { pin_set: true } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wallet"] });
      toast.success("Transaction PIN flagged on this device");
    },
  });

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Profile</p>
        <h1 className="mt-1 font-display text-4xl tracking-tight">Your TOPASU ID.</h1>
      </div>
      <Card>
        <CardContent className="space-y-3 p-6">
          <p className="text-sm">{user?.primaryEmail}</p>
          <div className="flex flex-wrap gap-2">
            <Badge tone={w?.kyc_status === "verified" ? "sage" : "muted"}>KYC {w?.kyc_status}</Badge>
            <Badge tone={w?.pin_set ? "sage" : "muted"}>{w?.pin_set ? "PIN set" : "PIN off"}</Badge>
          </div>
          <p className="font-mono text-sm tracking-[0.14em]">{w?.referral_code}</p>
          <p className="text-xs text-muted-foreground">Share the code. Inviter earns 500 on the first paid fill.</p>
        </CardContent>
      </Card>
      <div className="space-y-2">
        <Label htmlFor="name">Display name</Label>
        <Input
          id="name"
          defaultValue={w?.display_name ?? ""}
          placeholder={user?.displayName ?? "Name"}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Phone</Label>
        <Input
          id="phone"
          defaultValue={w?.phone ?? ""}
          placeholder="+234…"
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ref">Someone referred you?</Label>
        <Input id="ref" placeholder="TPSU code" onChange={(e) => setRef(e.target.value.toUpperCase())} />
      </div>
      <Button className="w-full" onClick={() => save.mutate()} disabled={save.isPending}>
        Save
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => kyc.mutate()} disabled={w?.kyc_status === "verified"}>
          Verify identity
        </Button>
        <Button variant="outline" onClick={() => pin.mutate()} disabled={w?.pin_set}>
          Set transaction PIN
        </Button>
      </div>
    </div>
  );
}
