import type { EventView } from "@/game-engine/events";
import { cn } from "@/lib/utils";
import { ActionButton } from "./action-button";
import { ClampedText } from "./clamped-text";

const IMPORTANCE: Record<string, string> = { minor: "", moderate: "", major: "Big decision", life: "Life decision" };

/** A decision event: the situation, then two or three choices with their costs. Big ones ask to confirm. */
export function DecisionCard({ ev, dateLabel, expiresLabel, from }: { ev: EventView; dateLabel: string; expiresLabel: string | null; from: string | null }) {
  const big = ev.importance === "major" || ev.importance === "life";
  const tag = IMPORTANCE[ev.importance] || ev.category;
  const titleId = `ev-${ev.id}`;
  return (
    <article className={cn("decision-in rounded-2xl bg-surface px-4 pt-3.5", ev.rarity === "rare" && "rarity-rare", ev.rarity === "legendary" && "rarity-legendary")} aria-labelledby={titleId}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
        {ev.rarity === "rare" && <span className="rarity-badge-rare rounded-full px-2 py-0.5 font-semibold">✦ Rare moment</span>}
        {ev.rarity === "legendary" && <span className="rarity-badge-legendary rounded-full px-2 py-0.5 font-semibold">★ Legendary moment</span>}
        <span className={cn("rounded-full px-2 py-0.5 font-semibold capitalize", big ? "bg-caution-soft text-caution" : "bg-accent-soft text-accent")}>{tag}</span>
        {from && <span className="text-muted">with {from}</span>}
        {expiresLabel ? <span className="ml-auto font-medium text-caution">{expiresLabel}</span> : <span className="ml-auto text-muted">{dateLabel}</span>}
      </div>
      <h2 id={titleId} className="mt-2 text-[20px] font-bold leading-tight tracking-tight text-ink">
        {ev.title}
      </h2>
      <ClampedText text={ev.body} className="mt-1.5 text-[15px] leading-[1.5] text-ink-soft" />
      <div className="mt-2 divide-y divide-line border-t border-line">
        {ev.choices.map((c) => (
          <ActionButton
            key={c.key}
            action={{ type: "choose", eventId: ev.id, choiceKey: c.key }}
            label={c.label}
            preview={c.preview}
            level={big ? (ev.importance as "major" | "life") : "activity"}
            tagLevel={false}
            blocked={c.unavailable}
            confirmTitle={c.label}
            confirmBody={ev.title}
          />
        ))}
      </div>
    </article>
  );
}
