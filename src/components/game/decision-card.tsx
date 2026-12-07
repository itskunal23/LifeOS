import { BookOpen, Briefcase, Coins, Heart, HeartPulse, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import type { EventView } from "@/game-engine/events";
import { cn } from "@/lib/utils";
import { ActionButton } from "./action-button";
import { ClampedText } from "./clamped-text";

/** Choices shown before "more options": three is a choice, seven is a menu. */
const SHOWN = 3;

/** Each part of life has its own colour and symbol, so a card says what it's about before you read it. */
const LIFE: Record<string, { label: string; icon: LucideIcon; band: string; chip: string }> = {
  social: { label: "Friends", icon: Heart, band: "bg-social-soft", chip: "bg-social text-white" },
  relationships: { label: "Friends", icon: Heart, band: "bg-social-soft", chip: "bg-social text-white" },
  romance: { label: "Romance", icon: Heart, band: "bg-social-soft", chip: "bg-social text-white" },
  academic: { label: "Study", icon: BookOpen, band: "bg-study-soft", chip: "bg-study text-white" },
  education: { label: "Study", icon: BookOpen, band: "bg-study-soft", chip: "bg-study text-white" },
  career: { label: "Career", icon: Briefcase, band: "bg-work-soft", chip: "bg-work text-white" },
  finance: { label: "Money", icon: Coins, band: "bg-money-soft", chip: "bg-money text-[#2b2140]" },
  health: { label: "Health", icon: HeartPulse, band: "bg-body-soft", chip: "bg-body text-white" },
  achievement: { label: "Milestone", icon: Trophy, band: "bg-money-soft", chip: "bg-money text-[#2b2140]" },
  life: { label: "Life", icon: Sparkles, band: "bg-story-soft", chip: "bg-story text-white" },
};

/** A decision event: the situation, then two or three choices with their costs. Life decisions ask to confirm. */
export function DecisionCard({ ev, dateLabel, expiresLabel, from }: { ev: EventView; dateLabel: string; expiresLabel: string | null; from: string | null }) {
  const big = ev.importance === "major" || ev.importance === "life";
  const life = LIFE[ev.category] ?? LIFE.life!;
  const Icon = life.icon;
  const titleId = `ev-${ev.id}`;
  // Only choices that change the shape of a life ask "are you sure?"; everything else is one tap.
  const choice = (c: EventView["choices"][number]) => (
    <ActionButton
      key={c.key}
      action={{ type: "choose", eventId: ev.id, choiceKey: c.key }}
      label={c.label}
      preview={c.preview}
      level={ev.importance === "life" ? "life" : "activity"}
      tagLevel={false}
      blocked={c.unavailable}
      confirmTitle={c.label}
      confirmBody={ev.title}
      className="choice px-3.5 active:bg-bg"
    />
  );
  return (
    <article className={cn("decision-in card overflow-hidden", ev.rarity === "rare" && "rarity-rare", ev.rarity === "legendary" && "rarity-legendary")} aria-labelledby={titleId}>
      <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1.5 border-b-2 border-outline px-4 py-2 text-[12.5px] font-bold", life.band)}>
        <span className={cn("flex items-center gap-1 rounded-full border-2 border-outline px-2 py-px", life.chip)}>
          <Icon aria-hidden className="size-3.5" strokeWidth={2.6} />
          {life.label}
        </span>
        {ev.rarity === "rare" && <span className="rarity-badge-rare rounded-full border-2 border-outline px-2 py-px">✦ Rare moment</span>}
        {ev.rarity === "legendary" && <span className="rarity-badge-legendary rounded-full border-2 border-outline px-2 py-px">★ Legendary moment</span>}
        {big && <span className="rounded-full border-2 border-outline bg-caution-soft px-2 py-px text-caution">{ev.importance === "life" ? "Life decision" : "Big decision"}</span>}
        {expiresLabel ? <span className="ml-auto text-caution">{expiresLabel}</span> : <span className="ml-auto text-muted">{dateLabel}</span>}
      </div>
      <div className="px-4 pb-4 pt-3">
        {from && <p className="text-[13px] font-bold text-muted">With {from}</p>}
        <h2 id={titleId} className="font-hand text-[22px] font-bold leading-tight text-ink">
          {ev.title}
        </h2>
        {ev.contentNote && <p className="mt-1 text-[12.5px] font-semibold text-muted">Content note: {ev.contentNote}</p>}
        <ClampedText text={ev.body} className="mt-1.5 text-[15.5px] leading-[1.55] text-ink-soft" />
        <div className="mt-3 space-y-2">
          {ev.choices.slice(0, SHOWN).map(choice)}
          {ev.choices.length > SHOWN && (
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-1 text-[15px] font-bold text-accent [&::-webkit-details-marker]:hidden">
                {ev.choices.length - SHOWN} more options
                <span className="transition-transform group-open:rotate-90">›</span>
              </summary>
              <div className="space-y-2">{ev.choices.slice(SHOWN).map(choice)}</div>
            </details>
          )}
        </div>
      </div>
    </article>
  );
}
