import { Link, useRouterState } from "@tanstack/react-router";
import { Fuel, LayoutDashboard, Truck, Wallet } from "lucide-react";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { cn } from "@/lib/utils";
import { Mark } from "./logo";

const WORKSPACES = [
  { to: "/app", label: "Customer", icon: Wallet },
  { to: "/station", label: "Station", icon: Fuel },
  { to: "/fleet", label: "Fleet", icon: Truck },
  { to: "/control", label: "Control", icon: LayoutDashboard },
] as const;

export function WorkspaceBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, isPending } = useCurrentUserState();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex items-center gap-2 text-foreground">
          <Mark className="size-7" />
          <span className="font-display text-lg tracking-tight">TOPASU</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {WORKSPACES.map((w) => {
            const on = pathname === w.to || pathname.startsWith(`${w.to}/`);
            return (
              <Link
                key={w.to}
                to={w.to}
                className={cn(
                  "rounded-md px-3 py-2 text-sm",
                  on ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {w.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          {isPending ? (
            <div className="size-8 animate-pulse rounded-full bg-secondary" />
          ) : user ? (
            <UserButton />
          ) : (
            <Link to="/login" className="text-sm text-muted-foreground hover:text-foreground">
              Sign in
            </Link>
          )}
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-border px-2 py-1 md:hidden">
        {WORKSPACES.map((w) => {
          const on = pathname === w.to || pathname.startsWith(`${w.to}/`);
          const Icon = w.icon;
          return (
            <Link
              key={w.to}
              to={w.to}
              className={cn(
                "flex min-h-11 min-w-16 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs",
                on ? "bg-secondary text-foreground" : "text-muted-foreground",
              )}
            >
              <Icon className="size-3.5" />
              {w.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
