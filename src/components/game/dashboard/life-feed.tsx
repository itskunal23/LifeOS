import { Sparkles } from "lucide-react";
import type { FeedEntry } from "@/features/views";
import { cn } from "@/lib/utils";

const TONE = { positive: "text-positive", negative: "text-negative", neutral: "text-muted" } as const;
const SHOWN = 5;

/** How today has gone so far, newest first: the running status of the day, always in view. */
export function TodaySoFar({ entries }: { entries: FeedEntry[] }) {
  const latest = [...entries].reverse();
  return (
    <section aria-labelledby="so-far">
      <h2 id="so-far" className="mb-1.5 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">
        Today so far
      </h2>
      <div className="rounded-2xl bg-surface px-4 py-3">
        {latest.length === 0 ? (
          <p className="text-[14.5px] text-muted">Nothing yet. Everything you do shows up here.</p>
        ) : (
          <>
            <Entries entries={latest.slice(0, SHOWN)} />
            {latest.length > SHOWN && (
              <details className="group mt-3">
                <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between text-[14px] font-medium text-accent [&::-webkit-details-marker]:hidden">
                  {latest.length - SHOWN} earlier
                  <span className="transition-transform group-open:rotate-90">›</span>
                </summary>
                <div className="mt-2">
                  <Entries entries={latest.slice(SHOWN)} />
                </div>
              </details>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function Entries({ entries }: { entries: FeedEntry[] }) {
  return (
    <ol className="relative ml-[5px] space-y-3 border-l border-line pl-4">
      {entries.map((e) => (
        <li key={e.id} className="relative">
          <span aria-hidden className={cn("absolute -left-[21.5px] top-[6px] size-[11px] rounded-full border-2 border-surface", e.kind === "milestone" ? "bg-caution" : e.kind === "rest" ? "bg-line-strong" : "bg-accent")} />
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
  );
}
