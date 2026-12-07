import type { EventView } from "@/game-engine/events";
import { cn } from "@/lib/utils";
import { ActionButton } from "./action-button";

const IMPORTANCE: Record<string, string> = { minor: "", moderate: "", major: "Major decision", life: "Life decision" };

/** A decision event. Choices show their costs and likely effects; big ones ask to confirm. */
export function DecisionCard({ ev, dateLabel, expiresLabel, from }: { ev: EventView; dateLabel: string; expiresLabel: string | null; from: string | null }) {
  const big = ev.importance === "major" || ev.importance === "life";
  return (
    <article className={cn("rounded-lg border bg-raised p-5 shadow-raised md:p-6", big ? "border-accent/50" : "border-line")} aria-labelledby={`ev-${ev.id}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="eyebrow">{IMPORTANCE[ev.importance] || ev.category}</span>
        <span className="font-mono text-[11px] text-faint">{dateLabel}</span>
        {expiresLabel && <span className="font-mono text-[11px] text-caution">{expiresLabel}</span>}
      </div>
      <h3 id={`ev-${ev.id}`} className="mt-2 font-serif text-[23px] leading-tight text-ink">
        {ev.title}
      </h3>
      {from && <p className="mt-1 text-[12.5px] text-muted">with {from}</p>}
      <p className="prose-story mt-3 whitespace-pre-line">{ev.body}</p>
      <div className="mt-4 divide-y divide-line border-t border-line">
        {ev.choices.map((c) => (
          <ActionButton
            key={c.key}
            action={{ type: "choose", eventId: ev.id, choiceKey: c.key }}
            label={c.label}
            preview={c.preview}
            level={big ? (ev.importance as "major" | "life") : "activity"}
            blocked={c.unavailable}
            confirmTitle={c.label}
            confirmBody={ev.title}
          />
        ))}
      </div>
    </article>
  );
}
