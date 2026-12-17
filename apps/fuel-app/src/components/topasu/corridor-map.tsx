import type { Station } from "@/lib/topasu/types";
import { cn } from "@/lib/utils";

const BOX = { minLat: 6.42, maxLat: 6.68, minLng: 3.30, maxLng: 4.02 };

function xy(lat: number, lng: number) {
  const x = ((lng - BOX.minLng) / (BOX.maxLng - BOX.minLng)) * 100;
  const y = (1 - (lat - BOX.minLat) / (BOX.maxLat - BOX.minLat)) * 100;
  return { x: Math.min(96, Math.max(4, x)), y: Math.min(92, Math.max(8, y)) };
}

export const CORRIDOR_FALLBACK: Station[] = [
  { id: "ST-0001", name: "TOPASU Yard", area: "Ikorodu Garage", address: "", lat: 6.6194, lng: 3.5105, status: "open", partner_tier: "flagship" },
  { id: "ST-0002", name: "Agric Corridor", area: "Agric", address: "", lat: 6.6012, lng: 3.4911, status: "open", partner_tier: "standard" },
  { id: "ST-0004", name: "Mile 12 Gate", area: "Ketu", address: "", lat: 6.5862, lng: 3.3874, status: "open", partner_tier: "standard" },
  { id: "ST-0005", name: "Ojota Junction", area: "Ojota", address: "", lat: 6.5868, lng: 3.3791, status: "open", partner_tier: "standard" },
  { id: "ST-0006", name: "Berger Gateway", area: "Berger", address: "", lat: 6.6374, lng: 3.3332, status: "open", partner_tier: "standard" },
  { id: "ST-0008", name: "Lekki Phase 1", area: "Lekki", address: "", lat: 6.4472, lng: 3.4718, status: "open", partner_tier: "premium" },
  { id: "ST-0009", name: "Apapa Wharf", area: "Apapa", address: "", lat: 6.4491, lng: 3.3654, status: "open", partner_tier: "marine" },
  { id: "ST-0010", name: "Ikorodu Jetty", area: "Ikorodu", address: "", lat: 6.6051, lng: 3.5052, status: "open", partner_tier: "marine" },
  { id: "ST-0012", name: "Ikeja GRA", area: "Ikeja", address: "", lat: 6.6018, lng: 3.3512, status: "open", partner_tier: "premium" },
];

export function CorridorMap({
  stations,
  activeId,
  onSelect,
}: {
  stations: Station[];
  activeId?: string;
  onSelect?: (id: string) => void;
}) {
  const pins = stations.length ? stations : CORRIDOR_FALLBACK;
  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-secondary">
      <svg viewBox="0 0 100 58" className="block h-auto w-full text-border">
        <rect width="100" height="58" className="fill-card" />
        <path d="M2 50 C 22 46, 40 52, 62 48 S 88 44, 98 46" className="fill-sage/10 stroke-sage/30" strokeWidth="6" />
        <path d="M6 42 C 22 38, 34 36, 48 34 S 72 28, 94 20" fill="none" stroke="currentColor" strokeWidth="1.1" />
        <path d="M18 6 C 22 18, 28 30, 36 54" fill="none" stroke="currentColor" strokeWidth="0.7" />
        <path d="M4 28 C 18 26, 30 24, 44 30" fill="none" className="stroke-primary/25" strokeWidth="0.6" />
        <text x="6" y="12" className="fill-muted-foreground" fontSize="3.1" fontFamily="IBM Plex Sans">Ikeja</text>
        <text x="78" y="14" className="fill-muted-foreground" fontSize="3.1" fontFamily="IBM Plex Sans">Epe</text>
        <text x="6" y="54" className="fill-muted-foreground" fontSize="3.1" fontFamily="IBM Plex Sans">Apapa</text>
        <text x="50" y="36" className="fill-primary" fontSize="3.3" fontFamily="Newsreader">Ikorodu corridor</text>
        {pins.map((s) => {
          const p = xy(s.lat, s.lng);
          const on = s.id === activeId;
          return (
            <g
              key={s.id}
              transform={`translate(${p.x} ${p.y})`}
              className={cn(onSelect && "cursor-pointer")}
              onClick={() => onSelect?.(s.id)}
            >
              <circle r={on ? 2.6 : 1.8} className={on ? "fill-primary" : "fill-sage"} />
              {on ? <circle r="4.4" className="fill-none stroke-primary" strokeWidth="0.45" /> : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
