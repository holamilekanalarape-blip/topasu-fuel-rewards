const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

const nairaExact = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function koboToNaira(kobo: number) {
  return kobo / 100;
}

export function formatNaira(kobo: number, exact = false) {
  const n = koboToNaira(kobo);
  return exact ? nairaExact.format(n) : naira.format(n);
}

export function formatPoints(points: number) {
  return new Intl.NumberFormat("en-NG").format(points);
}

export function formatLitres(litres: number | string) {
  const n = typeof litres === "string" ? Number(litres) : litres;
  return `${n.toLocaleString("en-NG", { maximumFractionDigits: 2 })} L`;
}

export function shortDate(iso: string | Date) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleString("en-NG", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ymd(d = new Date()) {
  return d.toISOString().slice(0, 10).replaceAll("-", "");
}
