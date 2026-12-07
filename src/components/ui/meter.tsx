import { cn } from "@/lib/utils";

/** A labelled 0 to 100 bar. `invert` for stats where high is bad (stress). */
export function Meter({ label, value, invert, className }: { label: string; value: number; invert?: boolean; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const bad = invert ? v >= 70 : v < 25;
  const warn = invert ? v >= 50 : v < 45;
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex items-baseline justify-between text-[11.5px]">
        <span className="text-muted">{label}</span>
        <span className={cn("font-display font-semibold", bad ? "text-negative" : warn ? "text-caution" : "text-ink-soft")}>{Math.round(v)}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sunken" role="meter" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-full rounded-full transition-[width] duration-500", bad ? "bg-negative" : warn ? "bg-caution" : "")} style={{ width: `${v}%`, background: bad || warn ? undefined : "var(--steel)" }} />
      </div>
    </div>
  );
}

export function Avatar({ initials, className, muted }: { initials: string; className?: string; muted?: boolean }) {
  return (
    <span aria-hidden className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-full font-display text-[13px] font-semibold", muted ? "bg-sunken text-faint" : "bg-accent-soft text-accent", className)}>
      {initials}
    </span>
  );
}

export function SectionTitle({ children, aside, id }: { children: React.ReactNode; aside?: React.ReactNode; id?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-4 border-b border-line pb-2">
      <h2 id={id} className="font-display text-[15px] font-semibold text-ink">
        {children}
      </h2>
      {aside}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-[14px] text-muted">{children}</p>;
}
