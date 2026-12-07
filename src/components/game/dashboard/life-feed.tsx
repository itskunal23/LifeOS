"use client";
import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { FeedDay } from "@/features/views";
import { cn } from "@/lib/utils";

const TONE = { positive: "text-positive", negative: "text-negative", neutral: "text-muted" } as const;

/**
 * Your life, day by day: what you did and what it changed, today first, so the page never
 * has to jump after loading. `today` renders under today's entries: decisions, what's
 * next, quick actions. Pressing Next day brings you back up to the new day's heading.
 */
export function LifeFeed({ days, today }: { days: FeedDay[]; today: React.ReactNode }) {
  const day = days[0]?.day;
  const lastDay = useRef<number | null>(null);
  const [turned, setTurned] = useState(false);

  useEffect(() => {
    if (day === undefined) return;
    const newDay = lastDay.current !== null && day > lastDay.current;
    lastDay.current = day;
    setTurned(newDay);
    if (newDay) window.scrollTo({ top: 0 });
  }, [day]);

  return (
    <div>
      {days.map((d) => (
        <section key={d.day} aria-labelledby={`day-${d.day}`} className="pb-6">
          <h2 id={`day-${d.day}`} className={cn("sticky top-0 z-10 -mx-4 flex items-baseline gap-2.5 bg-white/90 px-4 pb-2 pt-3 backdrop-blur-xl", d.isToday && turned && "day-turn")}>
            <span className={cn("font-bold tracking-tight", d.isToday ? "text-[32px] text-ink" : "text-[21px] text-ink-soft")}>{d.weekday}</span>
            <span className="text-[14px] font-medium text-muted">{d.dateLabel}</span>
            {d.isToday && <span className="ml-auto rounded-full bg-accent px-2.5 py-0.5 text-[12px] font-semibold text-white">Today</span>}
          </h2>
          {d.entries.length > 0 && (
            <ol className="relative ml-[7px] space-y-3.5 border-l border-line pl-5 pt-1">
              {d.entries.map((e) => (
                <li key={e.id} className="relative">
                  <span aria-hidden className={cn("absolute -left-[26px] top-[6px] size-[11px] rounded-full border-2 border-bg", e.kind === "milestone" ? "bg-caution" : e.kind === "rest" ? "bg-line-strong" : "bg-accent")} />
                  <p className={cn("text-[15px] leading-snug", e.kind === "rest" ? "text-muted" : "text-ink", e.kind === "milestone" && "font-medium")}>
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
          )}
          {d.isToday && <div className="mt-5">{today}</div>}
        </section>
      ))}
    </div>
  );
}
