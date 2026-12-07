import { Banknote, Clock, Dices, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PreviewData {
  hours?: number;
  energy?: number;
  costCents?: number;
  certainty?: string;
  benefits?: string[];
  risks?: string[];
}

export function formatHours(h: number) {
  if (h <= 0) return null;
  if (h < 1) return `${Math.round(h * 60)} min`;
  return `${Number.isInteger(h) ? h : h.toFixed(1).replace(/\.0$/, "")} hr`;
}

export function money(cents: number, opts: { sign?: boolean; exact?: boolean } = {}) {
  const v = Math.abs(cents) / 100;
  const s = v.toLocaleString("en-US", { minimumFractionDigits: opts.exact ? 2 : 0, maximumFractionDigits: opts.exact || v < 100 ? 2 : 0 });
  const sign = cents < 0 ? "−" : opts.sign && cents > 0 ? "+" : "";
  return `${sign}$${s}`;
}

// How sure the outcome is, said the way a person would say it.
const CERTAINTY: Record<string, string> = { likely: "Usually works", uncertain: "Could go either way", "long shot": "Long shot" };

/** The compact cost line shown under every action: time, energy, money, certainty. */
export function PreviewMeta({ p, className }: { p: PreviewData; className?: string }) {
  const hrs = p.hours ? formatHours(p.hours) : null;
  // Every choice says what it costs, even when the answer is nothing.
  if (!hrs && !p.energy && !p.costCents && !(p.certainty && CERTAINTY[p.certainty])) return <p className={cn("text-[12.5px] text-muted", className)}>No cost</p>;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted", className)}>
      {hrs && (
        <span className="inline-flex items-center gap-1">
          <Clock aria-hidden className="size-3" />
          {hrs}
        </span>
      )}
      {p.energy ? (
        <span className={cn("inline-flex items-center gap-1", p.energy < 0 && "text-positive")}>
          <Zap aria-hidden className="size-3" />
          {p.energy > 0 ? `−${p.energy}` : `+${-p.energy}`} energy
        </span>
      ) : null}
      {p.costCents ? (
        <span className="inline-flex items-center gap-1">
          <Banknote aria-hidden className="size-3" />
          {money(p.costCents)}
        </span>
      ) : null}
      {p.certainty && CERTAINTY[p.certainty] && (
        <span className="inline-flex items-center gap-1">
          <Dices aria-hidden className="size-3" />
          {CERTAINTY[p.certainty]}
        </span>
      )}
    </div>
  );
}

export function PreviewDetail({ p }: { p: PreviewData }) {
  if (!p.benefits?.length && !p.risks?.length) return null;
  return (
    <ul className="mt-2 space-y-0.5 text-[13px] leading-snug">
      {p.benefits?.map((b) => (
        <li key={b} className="flex gap-2 text-ink-soft">
          <span aria-hidden className="text-positive">+</span>
          {b}
        </li>
      ))}
      {p.risks?.map((r) => (
        <li key={r} className="flex gap-2 text-muted">
          <span aria-hidden className="text-caution">!</span>
          {r}
        </li>
      ))}
    </ul>
  );
}
