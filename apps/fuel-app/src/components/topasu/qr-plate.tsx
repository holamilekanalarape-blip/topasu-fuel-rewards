function cells(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const bits: boolean[] = [];
  for (let i = 0; i < 21 * 21; i += 1) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    bits.push((h & 7) > 2);
  }
  const finder = (x: number, y: number) => {
    const inF = (ox: number, oy: number) => {
      const dx = x - ox;
      const dy = y - oy;
      return dx >= 0 && dx < 7 && dy >= 0 && dy < 7;
    };
    return inF(0, 0) || inF(14, 0) || inF(0, 14);
  };
  const finderFill = (x: number, y: number, ox: number, oy: number) => {
    const dx = x - ox;
    const dy = y - oy;
    const edge = dx === 0 || dy === 0 || dx === 6 || dy === 6;
    const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
    return edge || core;
  };
  return bits.map((on, i) => {
    const x = i % 21;
    const y = Math.floor(i / 21);
    if (finder(x, y)) {
      const ox = x < 7 ? 0 : 14;
      const oy = y < 7 && x < 7 ? 0 : y < 7 ? 0 : 14;
      const realOx = x >= 14 ? 14 : 0;
      const realOy = y >= 14 ? 14 : 0;
      return finderFill(x, y, realOx, realOy);
    }
    return on;
  });
}

export function QrPlate({
  payload,
  caption,
  size = 168,
}: {
  payload: string;
  caption?: string;
  size?: number;
}) {
  const grid = cells(payload);
  const cell = size / 21;
  return (
    <figure className="inline-flex flex-col items-center gap-3">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="rounded-md bg-primary p-0 text-ink"
        role="img"
        aria-label={caption ?? "Pump QR"}
      >
        <rect width={size} height={size} fill="currentColor" className="text-primary" />
        {grid.map((on, i) =>
          on ? (
            <rect
              key={i}
              x={(i % 21) * cell}
              y={Math.floor(i / 21) * cell}
              width={cell}
              height={cell}
              className="fill-ink"
            />
          ) : null,
        )}
      </svg>
      {caption ? (
        <figcaption className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
