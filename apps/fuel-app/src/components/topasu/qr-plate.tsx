import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QrPlate({
  payload,
  caption,
  size = 168,
}: {
  payload: string;
  caption?: string;
  size?: number;
}) {
  const [svg, setSvg] = useState("");

  useEffect(() => {
    let live = true;
    QRCode.toString(payload, {
      type: "svg",
      margin: 1,
      width: size,
      color: { dark: "#14140f", light: "#f4f1ea" },
      errorCorrectionLevel: "M",
    })
      .then((markup) => {
        if (live) setSvg(markup);
      })
      .catch(() => {
        if (live) setSvg("");
      });
    return () => {
      live = false;
    };
  }, [payload, size]);

  return (
    <figure className="inline-flex flex-col items-center gap-3">
      <div
        className="overflow-hidden rounded-md bg-[#f4f1ea] [&_svg]:h-full [&_svg]:w-full"
        style={{ width: size, height: size }}
        role="img"
        aria-label={caption ?? "Pump QR"}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {caption ? (
        <figcaption className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
