import type { EventView } from "@/game-engine/events";
import { cn } from "@/lib/utils";
import { ActionButton } from "./action-button";

const IMPORTANCE: Record<string, string> = { minor: "", moderate: "", major: "Big decision", life: "Life decision" };

/**
 * A decision event. Choices show their costs and likely effects; big ones ask to confirm.
 * `bare` drops the card chrome for use inside the event pop-up, which is the card itself.
 */
export function DecisionCard({ ev, dateLabel, expiresLabel, from, bare }: { ev: EventView; dateLabel: string; expiresLabel: string | null; from: string | null; bare?: boolean }) {
  const big = ev.importance === "major" || ev.importance === "life";
  const tag = IMPORTANCE[ev.importance] || ev.category;
  const titleId = `${bare ? "pev" : "ev"}-${ev.id}`; // the pop-up and the list can show the same event at once
  return (
    <article className={cn(bare ? "px-5 pt-6" : "rounded-2xl bg-surface px-4 pt-4")} aria-labelledby={titleId}>
      <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]", bare && "justify-center")}>
        <span className={cn("rounded-full px-2 py-0.5 font-semibold capitalize", big ? "bg-caution-soft text-caution" : "bg-accent-soft text-accent")}>{tag}</span>
        <span className="text-muted">{dateLabel}</span>
        {expiresLabel && <span className="font-medium text-caution">{expiresLabel}</span>}
      </div>
      <h3 id={titleId} className={cn("mt-2.5 text-[21px] font-bold leading-tight tracking-tight text-ink", bare && "text-center")}>
        {ev.title}
      </h3>
      {from && <p className={cn("mt-1 text-[13.5px] text-muted", bare && "text-center")}>with {from}</p>}
      <p className={cn("mt-3 whitespace-pre-line text-[15.5px] leading-[1.55] text-ink-soft", bare && "text-center")}>{ev.body}</p>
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
