import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** A stat as a chunky game meter: green when fine, honey when slipping, red when it needs you. */
export function StatBar({ label, value, invert, icon: Icon }: { label: string; value: number; invert?: boolean; icon?: LucideIcon }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const bad = invert ? v >= 70 : v < 25;
  const warn = invert ? v >= 50 : v < 45;
  const tone = bad ? "bg-negative" : warn ? "bg-money" : "bg-body";
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {Icon && <Icon aria-hidden className={cn("size-[18px] shrink-0", bad ? "text-negative" : "text-ink")} strokeWidth={2.4} />}
      <div className="relative h-[16px] min-w-0 flex-1 overflow-hidden rounded-full border-2 border-outline bg-sunken" role="meter" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out", tone, bad && "animate-pulse")} style={{ width: `${v}%` }} />
        <span aria-hidden className="absolute inset-x-1.5 top-[2px] h-[3px] rounded-full bg-white/35" />
      </div>
      <span className={cn("w-7 shrink-0 text-right text-[13px] font-extrabold tabular-nums", bad ? "text-negative" : "text-ink")}>{v}</span>
    </div>
  );
}
