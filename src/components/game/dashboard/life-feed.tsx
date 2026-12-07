import { Sparkles } from "lucide-react";
import type { FeedEntry } from "@/features/views";
import { cn } from "@/lib/utils";

const TONE = { positive: "text-positive", negative: "text-negative", neutral: "text-muted" } as const;

/** What you've done today and what it changed. Folded away: it's a record, not a decision. */
export function TodaySoFar({ entries }: { entries: FeedEntry[] }) {
  return (
    <details className="group mt-5 rounded-2xl bg-surface px-4">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-[15px] font-medium [&::-webkit-details-marker]:hidden">
        Earlier today
        <span className="text-[13px] font-normal text-muted">
          {entries.length} {entries.length === 1 ? "thing" : "things"} <span className="inline-block transition-transform group-open:rotate-90">›</span>
        </span>
      </summary>
      <ol className="relative mb-4 ml-[7px] space-y-3 border-l border-line pl-5">
        {entries.map((e) => (
          <li key={e.id} className="relative">
            <span aria-hidden className={cn("absolute -left-[26px] top-[6px] size-[11px] rounded-full border-2 border-surface", e.kind === "milestone" ? "bg-caution" : e.kind === "rest" ? "bg-line-strong" : "bg-accent")} />
            <p className={cn("text-[14.5px] leading-snug", e.kind === "rest" ? "text-muted" : "text-ink", e.kind === "milestone" && "font-medium")}>
              {e.kind === "milestone" && <Sparkles aria-label="Milestone" className="mr-1.5 inline size-3.5 -translate-y-px text-caution" />}
              {e.text}
              {e.time && <span className="ml-2 text-[12px] text-faint">{e.time}</span>}
            </p>
            {e.changes.length > 0 && (
              <p className="mt-0.5 text-[13px] font-medium leading-snug">
                {e.changes.map((c, i) => (
                  <span key={i} className={cn(TONE[c.tone], "mr-3 inline-block")}>
                    {c.label}
                  </span>
                ))}
              </p>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}
