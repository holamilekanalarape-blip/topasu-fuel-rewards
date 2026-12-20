import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Fuel,
  Lock,
  QrCode,
  Scale,
  Ship,
  Truck,
  Wallet,
} from "lucide-react";
import { SignedIn, SignedOut } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { publicCatalog } from "@/lib/topasu/api";
import { formatNaira } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Wordmark } from "@/components/topasu/logo";
import { CorridorMap } from "@/components/topasu/corridor-map";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const { isPending } = useCurrentUserState();
  const catalog = useQuery({ queryKey: ["catalog"], queryFn: () => publicCatalog() });
  const stations = catalog.data?.stations ?? [];

  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Wordmark />
        <div className="flex items-center gap-3">
          {isPending ? (
            <div className="h-8 w-8 animate-pulse rounded-full bg-secondary" />
          ) : (
            <>
              <SignedOut>
                <Button asChild size="sm" variant="outline">
                  <Link to="/login">Sign in</Link>
                </Button>
              </SignedOut>
              <SignedIn>
                <Button asChild size="sm">
                  <Link to="/app">Open app</Link>
                </Button>
              </SignedIn>
            </>
          )}
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-6 md:grid-cols-[1.15fr_0.85fr] md:items-end">
        <div>
          <Badge tone="sage">MVP · Rewards, not a listed token</Badge>
          <h1 className="mt-5 max-w-xl font-display text-[clamp(2.6rem,7vw,5.2rem)] leading-[0.95] tracking-tight">
            Fuel that comes back to you.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground">
            TOPASU records every eligible fill, credits a closed-loop ledger, and lets
            stations, fleets, and customers settle in naira. Points are loyalty value
            inside the yard — not something to speculate on.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/app">
                Enter the app
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/control">Control center</Link>
            </Button>
          </div>
          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-border pt-6">
            <Stat k="Stations" v="12" />
            <Stat k="Earn rule" v="₦100 → 1" />
            <Stat k="Token" v="Not live" />
          </dl>
        </div>
        <div className="space-y-3">
          <CorridorMap stations={stations} />
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
            Ikorodu · Ketu · Ojota · Apapa · Lekki
          </p>
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto grid max-w-6xl gap-0 md:grid-cols-4">
          <Step n="01" title="Fill" body="Scan the pump plate or start a buy. Station, pump, product, and litres are locked before money moves." />
          <Step n="02" title="Pay" body="Card and bank transfer through Paystack. Fuel credit and points settle on the ledger. Every charge is idempotent." />
          <Step n="03" title="Earn" body="The rewards engine applies ₦100 → 1 point, weekend 2×, first-fill and fleet multipliers from Control." />
          <Step n="04" title="Redeem" body="Points become fuel credit. Two balances, one ledger. No pretending points are naira or crypto." />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Four desks, one platform</p>
        <h2 className="mt-3 max-w-2xl font-display text-4xl tracking-tight md:text-5xl">
          Built as a fuel-commerce stack first.
        </h2>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Desk
            to="/app"
            icon={Wallet}
            title="Customer app"
            body="Wallet, QR scan, station locator, buy fuel, redeem, ledger. Phone-shaped on a laptop, full-width in the hand."
          />
          <Desk
            to="/station"
            icon={Fuel}
            title="Station console"
            body="Attendant tickets, pump QR plates, live sales, owner analytics for PMS, AGO, DPK and Jet A1."
          />
          <Desk
            to="/fleet"
            icon={Truck}
            title="Fleet desk"
            body="Company account, vehicle IDs, monthly naira caps, driver fills against the limit."
          />
          <Desk
            to="/control"
            icon={Scale}
            title="Control center"
            body="Rewards rules, corridor volume, fraud holds, and a Phase-2 token panel that stays dark until legal says otherwise."
          />
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-20 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-6 md:p-8">
          <QrCode className="size-5 text-sage" />
          <h3 className="mt-4 font-display text-3xl tracking-tight">Pump plates, not typed stations.</h3>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Every participating pump carries a TOPASU plate. The customer scans or
            enters a six-digit code. The app already knows station, pump, product,
            and ticket. Manual station entry is the fallback, not the default.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-6 md:p-8">
          <Lock className="size-5 text-sage" />
          <h3 className="mt-4 font-display text-3xl tracking-tight">A ledger, not a balance field.</h3>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Welcome, earn, redeem, referral, first-fill — each is a signed row.
            Current points equal the sum of valid entries. High-risk fills pay the
            station and hold rewards for review.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-6 md:p-8 md:col-span-2">
          <Ship className="size-5 text-sage" />
          <h3 className="mt-4 font-display text-3xl tracking-tight">
            Ikorodu yard → Lagos port → later, a token service.
          </h3>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            The same stack can sit under stations, barge logistics, and petroleum
            trading. The app never talks to a chain. If a TPSU asset is ever
            issued, it is a separate Token Service behind legal review, SEC
            incubation, and AML controls — not this wallet.
          </p>
          {catalog.data?.products ? (
            <div className="mt-6 flex flex-wrap gap-2">
              {catalog.data.products.map((p) => (
                <Badge key={p.code} tone="paper">
                  {p.code} {formatNaira(p.price_kobo)}/L
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <footer className="border-t border-border px-5 py-8 text-center text-xs text-muted-foreground">
        TOPASU Fuel · Powered by TOPASU Rewards · Closed-loop loyalty · Lagos
      </footer>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{k}</dt>
      <dd className="mt-1 font-display text-2xl tabular tracking-tight">{v}</dd>
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="border-b border-border p-6 md:border-b-0 md:border-r md:last:border-r-0">
      <p className="font-mono text-[11px] text-sage">{n}</p>
      <h3 className="mt-3 font-display text-2xl tracking-tight">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}

function Desk({
  to,
  icon: Icon,
  title,
  body,
}: {
  to: "/app" | "/station" | "/fleet" | "/control";
  icon: typeof Wallet;
  title: string;
  body: string;
}) {
  return (
    <Link
      to={to}
      className="group rounded-xl border border-border bg-card p-6 transition-colors duration-200 hover:border-primary/40"
    >
      <Icon className="size-5 text-sage" />
      <h3 className="mt-4 font-display text-2xl tracking-tight">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm text-primary">
        Open <ArrowRight className="size-4" />
      </span>
    </Link>
  );
}
