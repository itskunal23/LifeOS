import { cn } from "@/lib/utils";

/** A stat as a slim bar: green when fine, orange when slipping, red when it needs you. */
export function StatBar({ label, value, invert }: { label: string; value: number; invert?: boolean }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const bad = invert ? v >= 70 : v < 25;
  const warn = invert ? v >= 50 : v < 45;
  const tone = bad ? "bg-negative" : warn ? "bg-caution" : "bg-positive";
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between text-[11.5px]">
        <span className="font-medium text-muted">{label}</span>
        <span className={cn("font-semibold tabular-nums", bad ? "text-negative" : warn ? "text-caution" : "text-ink")}>{v}</span>
      </div>
      <div className="mt-1 h-[5px] overflow-hidden rounded-full bg-sunken" role="meter" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out", tone)} style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}
