import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

export function Badge({
  className,
  tone = "muted",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: "muted" | "sage" | "paper" | "hold" | "danger" }) {
  const tones = {
    muted: "bg-secondary text-muted-foreground",
    sage: "bg-sage/15 text-sage",
    paper: "bg-primary/10 text-primary",
    hold: "bg-hold/15 text-hold",
    danger: "bg-destructive/15 text-destructive",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em]",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
