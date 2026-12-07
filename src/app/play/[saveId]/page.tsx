import Link from "next/link";
import { ChevronRight, Lightbulb, MapPin } from "lucide-react";
import { ActionButton } from "@/components/game/action-button";
import { Screen, Sheet, SheetLink } from "@/components/game/dashboard/sheet";
import { TodaySoFar } from "@/components/game/dashboard/life-feed";
import { DecisionCard } from "@/components/game/decision-card";
import { PersonRow } from "@/components/game/person-row";
import { LifePanel } from "@/components/game/panels/life-panel";
import { PeoplePanel } from "@/components/game/panels/people-panel";
import { PlacesPanel } from "@/components/game/panels/places-panel";
import { WorkSchoolPanel } from "@/components/game/panels/work-panel";
import { TimeControls } from "@/components/game/time-controls";
import { TermEndPanel } from "@/components/game/year-end";
import { NPC_BY_KEY } from "@/content/npcs";
import { universityOf } from "@/content/universities";
import { feedView, situation, termEndView, todayView, type AgendaItem, type AttentionItem, type FeedEntry, type TodayView } from "@/features/views";
import { freeTierOver } from "@/game-engine/access";
import type { EventView } from "@/game-engine/events";
import { formatDate } from "@/game-engine/time";
import type { GameState } from "@/game-engine/types";
import { isSheet, isTab, SHEET_TITLE, sheetHref } from "@/lib/sheets";
import { cn } from "@/lib/utils";
import { getAccess } from "@/server/entitlements";
import { getFeed, getGame, requireUser } from "@/server/game-service";

export const metadata = { title: "Your life" };

const TONE = { neutral: "bg-line-strong", caution: "bg-caution", negative: "bg-negative", positive: "bg-positive" } as const;

export default async function GamePage({ params, searchParams }: { params: Promise<{ saveId: string }>; searchParams: Promise<{ sheet?: string; p?: string; at?: string }> }) {
  const { saveId } = await params;
  const sp = await searchParams;
  const sheet = isSheet(sp.sheet) ? sp.sheet : null;
  // Today's log loads alongside the game; it's secondary, so a failure just leaves it out.
  const feed = isTab(sheet) ? null : getFeed(saveId).catch(() => []);
  const [s, { user }] = await Promise.all([getGame(saveId), requireUser()]);
  const npcNames = Object.fromEntries(s.npcs.map((n) => [n.id, n.firstName]));

  // A tab replaces Today; the tab bar stays on screen.
  if (isTab(sheet)) {
    return (
      <Screen title={SHEET_TITLE[sheet]}>
        {sheet === "work" && <WorkSchoolPanel saveId={saveId} />}
        {sheet === "people" && <PeoplePanel saveId={saveId} p={typeof sp.p === "string" ? sp.p : null} />}
        {sheet === "places" && <PlacesPanel saveId={saveId} at={typeof sp.at === "string" ? sp.at : null} />}
        {sheet === "life" && <LifePanel saveId={saveId} />}
      </Screen>
    );
  }

  if (freeTierOver(s, await getAccess(user.id))) {
    // If the skip that reached the end of the term is still open, keep it on screen so its
    // result (the term's last days and the grades) can be read; closing it reveals the panel.
    return (
      <>
        <TermEndPanel firstName={s.character.firstName} school={universityOf(s).shortName} saveId={saveId} v={termEndView(s)} />
        {sheet === "time" && (
          <Sheet title={SHEET_TITLE.time} closeHref={`/play/${saveId}`} npcNames={npcNames}>
            <p className="text-[15px] text-ink-soft">Your free first term is complete. Close this to see how it went.</p>
          </Sheet>
        )}
      </>
    );
  }

  const v = todayView(s);
  // Only today's entries: older days live in My Life.
  const today = feedView(s, (await feed) ?? []).find((d) => d.isToday);

  return (
    <>
      {/* On move-in morning the log only holds the setup itself, so there's nothing to look back on yet. */}
      <Today s={s} v={v} saveId={saveId} log={today && (s.save.day > 0 || s.save.hour > 8) ? today.entries : []} />
      {sheet === "time" && (
        <Sheet title={SHEET_TITLE.time} closeHref={`/play/${saveId}`} npcNames={npcNames}>
          <TimeControls routines={v.routines} blockedReason={v.skipBlockedReason} hour={v.header.hour} />
        </Sheet>
      )}
    </>
  );
}

function Decision({ s, d }: { s: GameState; d: EventView }) {
  const npc = d.npcKey ? s.npcs.find((n) => n.npcKey === d.npcKey) : null;
  const left = d.expiresDay !== null ? d.expiresDay - s.save.day : null;
  return (
    <DecisionCard
      ev={d}
      dateLabel={formatDate(d.day)}
      expiresLabel={left === null ? null : left <= 0 ? "Decide today" : `${left} day${left === 1 ? "" : "s"} to decide`}
      from={npc ? `${npc.firstName} ${npc.lastName}` : d.npcKey ? (NPC_BY_KEY[d.npcKey]?.firstName ?? null) : null}
    />
  );
}

/** The next thing on today's schedule, with the one button that gets you there. */
function NextUp({ a, here, hour, saveId, prominent }: { a: AgendaItem; here: string; hour: number; saveId: string; prominent?: boolean }) {
  const away = a.whereKey && a.whereKey !== here;
  // You can head over an hour early, but it isn't "now" until it starts.
  const when = a.state === "now" && hour >= a.hour ? "Now" : `Today, ${a.time}`;
  const button = !a.action ? null : a.action.type === "work" ? (
    <SheetLink sheet="work" href={sheetHref(saveId, "work", {}, "work")} className="btn-steel flex min-h-11 items-center rounded-full px-4 text-[14.5px]">
      Work
    </SheetLink>
  ) : (
    // One tap: off you go, and you're there for it. Arriving early just means waiting for it to start.
    <ActionButton
      action={{ type: "activity", key: a.action.key, targetId: a.action.targetId }}
      via={away ? a.whereKey : null}
      label={a.action.key === "lecture" ? "Attend" : "Go"}
      variant={prominent ? "primary" : "pill"}
      className={prominent ? "min-h-11 shrink-0 rounded-full px-5" : "min-h-11 shrink-0"}
    />
  );
  return (
    <div className={cn("flex items-center gap-3", prominent ? "card p-4" : "py-3")}>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[13px] font-bold", when === "Now" ? "text-accent" : "text-muted")}>
          {when}, at {a.where}
        </p>
        <p className={cn("font-bold leading-snug", prominent ? "text-[17px]" : "text-[15.5px]")}>{a.title}</p>
      </div>
      {button}
    </div>
  );
}

/** What you're working toward, always visible: the objective, your top goal's progress and the term clock. */
function Aim({ v, saveId }: { v: TodayView; saveId: string }) {
  const goal = v.goals[0];
  return (
    <Link href={sheetHref(saveId, "life", {}, "goals")} className="block card bg-story-soft px-4 py-3 active:translate-y-0.5" aria-label={`Your goal: ${v.objective.title}`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-bold text-muted">Your goal</p>
        {v.term && <p className="truncate text-[12.5px] text-muted">{v.term.next}</p>}
      </div>
      <p className="mt-0.5 font-hand text-[18px] font-bold leading-snug">{v.objective.title}</p>
      {v.objective.steps && <Steps steps={v.objective.steps} />}
      {goal && (
        <div className="mt-2">
          <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
            <span className="truncate font-medium text-ink-soft">{goal.name}</span>
            <span className="shrink-0 tabular-nums text-muted">{goal.progress.label}</span>
          </div>
          <div className="mt-1 h-[12px] overflow-hidden rounded-full border-2 border-outline bg-sunken" role="meter" aria-label={goal.name} aria-valuenow={Math.round(goal.progress.value * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-story transition-[width] duration-700 ease-out" style={{ width: `${Math.round(goal.progress.value * 100)}%` }} />
          </div>
        </div>
      )}
    </Link>
  );
}

/** Checkpoints toward the objective: ticked ones filled in, the next one named. */
function Steps({ steps }: { steps: { label: string; done: boolean }[] }) {
  const done = steps.filter((x) => x.done).length;
  const next = steps.find((x) => !x.done);
  return (
    <div className="mt-2">
      <ol className="flex gap-1.5" aria-label={`${done} of ${steps.length} done`}>
        {steps.map((x) => (
          <li key={x.label} title={x.label} className={cn("h-3 flex-1 rounded-full border-2 border-outline", x.done ? "bg-story" : "bg-surface")}>
            <span className="sr-only">
              {x.label}: {x.done ? "done" : "not yet"}
            </span>
          </li>
        ))}
      </ol>
      {next && <p className="mt-1.5 text-[13px] font-bold text-ink-soft">Next: {next.label.toLowerCase()}</p>}
    </div>
  );
}

/** The one thing worth knowing most, if anything is pressing. */
function Notice({ a }: { a: AttentionItem }) {
  const body = (
    <>
      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", TONE[a.tone])} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">{a.title}</span>
        <span className="block text-[13px] leading-snug text-muted">{a.detail}</span>
      </span>
    </>
  );
  return a.href ? (
    <Link href={a.href} className="flex gap-3 card px-4 py-3 active:opacity-70">
      {body}
      <ChevronRight aria-hidden className="mt-0.5 size-[18px] shrink-0 text-accent" />
    </Link>
  ) : (
    <div className="flex gap-3 card-quiet px-4 py-3">{body}</div>
  );
}

/**
 * Today is the whole game: what's happening, what you could do (wherever it is, one tap each),
 * and how the day has gone so far. Nothing to go looking for.
 */
function Today({ s, v, saveId, log }: { s: GameState; v: TodayView; saveId: string; log: FeedEntry[] }) {
  const here = v.header.location.key;
  const decision = v.decisions[0];
  const next = v.agenda.find((a) => (a.state === "now" || a.state === "upcoming") && a.action);
  const notice = v.attention.find((a) => a.tone === "negative") ?? v.attention.find((a) => a.tone === "caution");
  // A waiting decision is the one thing on screen; only a class about to start may sit beside it.
  const person = decision ? undefined : v.people.find((p) => p.met && p.options.some((o) => !o.blocked));
  const opening = decision ? null : v.opening;
  // Five rows at most, counting the class, the person and the job: enough to choose from at a glance.
  const plan = decision ? [] : v.plan.slice(0, Math.max(2, 5 - (next ? 1 : 0) - (person ? 1 : 0) - (opening ? 1 : 0)));
  const empty = !next && !person && plan.length === 0 && !opening;

  return (
    <div className="space-y-4">
      {/* The narrator: where you are, and what the moment feels like. */}
      <div className="px-1">
        <p className="inline-flex items-center gap-1 rounded-full border-2 border-outline bg-surface px-2.5 py-0.5 text-[12.5px] font-bold text-ink">
          <MapPin aria-hidden className="size-3.5 text-social" strokeWidth={2.6} />
          {v.header.location.name}
        </p>
        <p className="mt-2 font-hand text-[17px] leading-snug text-ink">{situation(s)}</p>
      </div>

      {decision && (
        <section aria-label="Your decision" className="space-y-2">
          <Decision s={s} d={decision} />
          {v.decisions.length > 1 && <p className="px-1 text-[13px] text-muted">{v.decisions.length - 1} more waiting after this one.</p>}
        </section>
      )}

      {notice && !decision && <Notice a={notice} />}

      {!(decision && empty) && (
      <section aria-labelledby="do">
        <h2 id="do" className="mb-1.5 px-1 font-hand text-[17px] font-bold text-ink">
          {decision ? "Don't miss" : "What will you do?"}
        </h2>
        <div className="card px-4">
          {empty ? (
            <p className="py-3.5 text-[15px] text-muted">{v.header.hour >= 21 ? "It's late and everything's closed. Press Next day to sleep." : "Nothing on right now. Press Next day, or skip ahead."}</p>
          ) : (
            <ul className="divide-y divide-line">
              {next && (
                <li>
                  <NextUp a={next} here={here} hour={v.header.hour} saveId={saveId} />
                </li>
              )}
              {person && <PersonRow person={person} saveId={saveId} />}
              {plan.map((a) => (
                <li key={a.id}>
                  <ActionButton action={a.action} via={a.via} label={a.label} hint={a.where ? `At ${a.where}` : undefined} preview={a} level={a.level} />
                </li>
              ))}
              {opening && (
                <li>
                  <ActionButton action={{ type: "apply", positionKey: opening.key }} label={`Apply: ${opening.title}`} description={`${opening.org}, ${opening.pay}`} />
                </li>
              )}
            </ul>
          )}
        </div>
      </section>
      )}

      {log.length > 0 && <TodaySoFar entries={log} />}

      {!decision && <Aim v={v} saveId={saveId} />}

      {s.save.day === 0 && !decision && (
        <p className="flex gap-2 px-1 text-[13.5px] leading-snug text-muted">
          <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-caution" />
          Tap what you want to do and the game takes you there. When you&apos;re done for the day, press Next day.
        </p>
      )}
    </div>
  );
}
