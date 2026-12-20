import { useEffect, useRef, useState } from "react";
import { parsePumpScan } from "@/lib/topasu/scan";
import { Button } from "@/components/ui/button";

export function PumpScanner({ onCode }: { onCode: (code: string) => void }) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  useEffect(() => {
    if (!on) return;
    let dead = false;
    let stop: (() => Promise<void>) | null = null;
    (async () => {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (dead) return;
      const scanner = new Html5Qrcode("topasu-qr");
      stop = async () => {
        try {
          await scanner.stop();
          scanner.clear();
        } catch {
          /* already stopped */
        }
      };
      await scanner.start(
        { facingMode: "environment" },
        { fps: 8, qrbox: { width: 220, height: 220 } },
        (text) => {
          const parsed = parsePumpScan(text);
          if (!parsed.code) return;
          onCodeRef.current(parsed.code);
          setOn(false);
        },
        () => {},
      );
    })().catch((err: Error) => {
      if (!dead) setError(err.message || "Camera unavailable");
    });
    return () => {
      dead = true;
      void stop?.();
    };
  }, [on]);

  return (
    <div className="space-y-3">
      {on ? (
        <div id="topasu-qr" className="overflow-hidden rounded-lg border border-border bg-black" />
      ) : null}
      <Button type="button" variant={on ? "outline" : "default"} className="w-full" onClick={() => {
        setError("");
        setOn((v) => !v);
      }}>
        {on ? "Stop camera" : "Scan pump plate"}
      </Button>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
