"use client";
import { useState } from "react";
import { Moon, FastForward } from "lucide-react";
import { cn } from "@/lib/utils";
import { ActionButton } from "./action-button";

type Routine = "balanced" | "focused" | "social" | "rest";

/** End the day, or let a routine play out for a week or the rest of the term. */
export function TimeControls({ routines, blockedReason, hour }: { routines: { key: Routine; label: string; description: string }[]; blockedReason: string | null; hour: number }) {
  const [routine, setRoutine] = useState<Routine>("balanced");
  const current = routines.find((r) => r.key === routine);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Moon aria-hidden className="size-4 text-muted" />
        <ActionButton
          action={{ type: "end_day" }}
          label={hour >= 21 ? "Go to sleep" : "End the day"}
          className="rounded-xl px-6 py-3 text-[15px]"
          variant="primary"
        />
        <span className="text-[12.5px] text-muted">{hour < 18 ? "Ending early means more rest, but you miss anything left on today." : "Sleep restores energy. Late nights cost you tomorrow."}</span>
      </div>
      <fieldset className="border-t border-line pt-4">
        <legend className="eyebrow mb-2 flex items-center gap-2">
          <FastForward aria-hidden className="size-3.5" /> Skip ahead
        </legend>
        <div role="radiogroup" aria-label="Routine" className="flex flex-wrap gap-1.5">
          {routines.map((r) => (
            <button
              key={r.key}
              type="button"
              role="radio"
              aria-checked={routine === r.key}
              onClick={() => setRoutine(r.key)}
              className={cn("rounded-full border px-3 py-1 text-[13px]", routine === r.key ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:text-ink")}
            >
              {r.label}
            </button>
          ))}
        </div>
        {current && <p className="mt-2 text-[13px] text-muted">{current.description}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <ActionButton action={{ type: "skip", span: "week", routine }} label="Live the next week" variant="pill" blocked={blockedReason} />
          <ActionButton
            action={{ type: "skip", span: "term", routine }}
            label="Skip to the next milestone"
            variant="pill"
            level="major"
            blocked={blockedReason}
            confirmTitle="Skip ahead to the next milestone?"
            confirmBody={`Your ${current?.label.toLowerCase()} routine will play out until term ends or something needs your decision. You won't make individual choices along the way.`}
          />
        </div>
        {blockedReason && <p className="mt-2 text-[12.5px] text-caution">{blockedReason}</p>}
      </fieldset>
    </div>
  );
}
