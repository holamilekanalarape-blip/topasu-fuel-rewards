import { cn } from "@/lib/utils";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="currentColor" className="text-primary" />
      <path
        d="M16 7c0 0-6 7.2-6 12.2A6 6 0 0 0 16 25a6 6 0 0 0 6-5.8C22 14.2 16 7 16 7z"
        className="fill-ink"
      />
      <circle cx="16" cy="18.5" r="2.1" className="fill-sage" />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <Mark />
      <span className="leading-none">
        <span className="block font-display text-[1.35rem] tracking-tight">TOPASU</span>
        {!compact && (
          <span className="block text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
            Fuel
          </span>
        )}
      </span>
    </span>
  );
}
