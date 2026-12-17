import { Link, useRouterState } from "@tanstack/react-router";
import { Home, MapPin, QrCode, Receipt, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AuthGate } from "./auth-gate";
import { WorkspaceBar } from "./workspace-nav";

const TABS = [
  { to: "/app", label: "Home", icon: Home },
  { to: "/app/stations", label: "Stations", icon: MapPin },
  { to: "/app/scan", label: "Scan", icon: QrCode },
  { to: "/app/wallet", label: "Wallet", icon: Wallet },
  { to: "/app/transactions", label: "Ledger", icon: Receipt },
] as const;

export function AppChrome({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <AuthGate>
      <div className="min-h-dvh bg-background pb-20">
        <WorkspaceBar />
        <div className="mx-auto w-full max-w-6xl">{children}</div>
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
          <div className="mx-auto grid max-w-lg grid-cols-5">
            {TABS.map((t) => {
              const on = t.to === "/app" ? pathname === "/app" || pathname === "/app/" : pathname.startsWith(t.to);
              const Icon = t.icon;
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px]",
                    on ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" />
                  {t.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </AuthGate>
  );
}

export function DeskChrome({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <div className="min-h-dvh bg-background">
        <WorkspaceBar />
        <div className="mx-auto w-full max-w-6xl px-4 py-6">{children}</div>
      </div>
    </AuthGate>
  );
}
