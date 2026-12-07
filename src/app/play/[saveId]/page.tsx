import Link from "next/link";
import { ChevronRight, FastForward, MessageCircle } from "lucide-react";
import { ActionButton } from "@/components/game/action-button";
import { EventPopup } from "@/components/game/dashboard/event-popup";
import { LifeFeed } from "@/components/game/dashboard/life-feed";
import { Sheet, SheetLink } from "@/components/game/dashboard/sheet";
import { DecisionCard } from "@/components/game/decision-card";
import { PersonRow } from "@/components/game/person-row";
import { LifePanel } from "@/components/game/panels/life-panel";
import { PeoplePanel } from "@/components/game/panels/people-panel";
import { PlacesPanel } from "@/components/game/panels/places-panel";
import { WorkSchoolPanel } from "@/components/game/panels/work-panel";
import { StartGuide } from "@/components/game/start-guide";
import { TimeControls } from "@/components/game/time-controls";
import { YearEndPanel } from "@/components/game/year-end";
import { NPC_BY_KEY } from "@/content/npcs";
import { universityOf } from "@/content/universities";
import { feedView, lifeView, todayView, type TodayView } from "@/features/views";
import { freeYearOver } from "@/game-engine/access";
import type { EventView } from "@/game-engine/events";
import { formatDate } from "@/game-engine/time";
import type { GameState } from "@/game-engine/types";
import { isSheet, SHEET_TITLE, sheetHref } from "@/lib/sheets";
import { cn } from "@/lib/utils";
import { getAccess } from "@/server/entitlements";
import { getFeed, getGame, getHistory, requireUser } from "@/server/game-service";

export const metadata = { title: "Your life" };

const TONE = { neutral: "bg-line-strong", caution: "bg-caution", negative: "bg-negative", positive: "bg-positive" } as const;

export default async function DashboardPage({ params, searchParams }: { params: Promise<{ saveId: string }>; searchParams: Promise<{ sheet?: string; p?: string; at?: string }> }) {
  const { saveId } = await params;
  const sp = await searchParams;
  // The feed doesn't need the game first, so both load in the same round trip.
  const [s, { user }, feedRows] = await Promise.all([getGame(saveId), requireUser(), getFeed(saveId)]);
  const sheet = isSheet(sp.sheet) ? sp.sheet : null;
  const npcNames = Object.fromEntries(s.npcs.map((n) => [n.id, n.firstName]));

  if (freeYearOver(s, await getAccess(user.id))) {
    const recap = lifeView(s, await getHistory(s)).recaps.find((r) => r.year === 1) ?? null;
    return (
      <div className="pt-6">
        <YearEndPanel firstName={s.character.firstName} school={universityOf(s).shortName} saveId={saveId} recap={recap} guest={!!user.is_anonymous} />
        {sheet === "life" && (
          <Sheet title={SHEET_TITLE.life} closeHref={`/play/${saveId}`} npcNames={npcNames}>
            <LifePanel saveId={saveId} />
          </Sheet>
        )}
      </div>
    );
  }

  const v = todayView(s);
  const days = feedView(s, feedRows);
  const first = v.decisions[0];

  return (
    <>
      {/* Rendered first so it sits on top: something happened, and it wants an answer. */}
      {first && !sheet && (
        <EventPopup key={first.id} eventId={first.id} npcNames={npcNames}>
          <Decision s={s} d={first} bare />
        </EventPopup>
      )}
      <LifeFeed days={days} today={<Today s={s} v={v} saveId={saveId} />} />
      {sheet && (
        <Sheet key={sheet} title={SHEET_TITLE[sheet]} closeHref={`/play/${saveId}`} npcNames={npcNames}>
          {sheet === "work" && <WorkSchoolPanel saveId={saveId} />}
          {sheet === "people" && <PeoplePanel saveId={saveId} p={typeof sp.p === "string" ? sp.p : null} />}
          {sheet === "places" && <PlacesPanel saveId={saveId} at={typeof sp.at === "string" ? sp.at : null} />}
          {sheet === "life" && <LifePanel saveId={saveId} />}
          {sheet === "time" && <TimeControls routines={v.routines} blockedReason={v.skipBlockedReason} hour={v.header.hour} />}
        </Sheet>
      )}
    </>
  );
}

function Decision({ s, d, bare }: { s: GameState; d: EventView; bare?: boolean }) {
  const npc = d.npcKey ? s.npcs.find((n) => n.npcKey === d.npcKey) : null;
  const left = d.expiresDay !== null ? d.expiresDay - s.save.day : null;
  return (
    <DecisionCard
      ev={d}
      bare={bare}
      dateLabel={formatDate(d.day)}
      expiresLabel={left === null ? null : left <= 0 ? "Decide today" : `${left} day${left === 1 ? "" : "s"} to decide`}
      from={npc ? `${npc.firstName} ${npc.lastName}` : d.npcKey ? (NPC_BY_KEY[d.npcKey]?.firstName ?? null) : null}
    />
  );
}

function Heading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h3 id={id} className="mb-2 px-1 text-[20px] font-bold tracking-tight">
      {children}
    </h3>
  );
}

/** What sits under today's entries: anything waiting on you, what's next, and quick things to do. */
function Today({ s, v, saveId }: { s: GameState; v: TodayView; saveId: string }) {
  const here = v.header.location.key;
  const upcoming = v.agenda.filter((a) => a.state === "now" || a.state === "upcoming").slice(0, 3);
  const quick = v.suggestions.slice(0, 5);

  return (
    <div className="space-y-7">
      {s.save.day < 3 && <StartGuide saveId={saveId} firstName={s.character.firstName} />}

      {v.decisions.length > 0 && (
        <section aria-labelledby="decisions" className="space-y-3">
          <Heading id="decisions">Waiting on you</Heading>
          {v.decisions.map((d) => (
            <Decision key={d.id} s={s} d={d} />
          ))}
        </section>
      )}

      <section aria-labelledby="do">
        <Heading id="do">What will you do?</Heading>
        <div className="rounded-2xl bg-surface px-4">
          {quick.length === 0 ? (
            <p className="py-3.5 text-[15px] text-muted">It&apos;s late and most places are closed. Press Next day to sleep.</p>
          ) : (
            <div className="divide-y divide-line">
              {quick.map((a) =>
                a.here ? (
                  <ActionButton key={`${a.key}-${a.targetId ?? ""}`} action={{ type: "activity", key: a.key, targetId: a.targetId }} label={a.label} preview={a} level={a.level} blocked={a.blocked} />
                ) : (
                  <ActionButton key={`go-${a.locationKey}`} action={{ type: "travel", to: a.locationKey }} label={`Go to ${a.locationName}`} hint={`to ${a.label.toLowerCase()}`} quiet />
                ),
              )}
            </div>
          )}
          <SheetLink sheet="places" href={sheetHref(saveId, "places")} className="-mx-4 flex items-center justify-between border-t border-line px-4 py-3.5 text-[15px] font-medium text-accent active:bg-sunken">
            More things to do
            <ChevronRight aria-hidden className="size-[18px]" />
          </SheetLink>
        </div>
      </section>

      {upcoming.length > 0 && (
        <section aria-labelledby="next">
          <Heading id="next">Coming up today</Heading>
          <ol className="divide-y divide-line rounded-2xl bg-surface px-4">
            {upcoming.map((a) => {
              const away = a.whereKey && a.whereKey !== here;
              return (
                <li key={a.id} className="flex items-center gap-3 py-3">
                  <span className={cn("w-12 shrink-0 text-[13px] tabular-nums", a.state === "now" ? "font-bold text-accent" : "text-muted")}>{a.state === "now" ? "Now" : a.time}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium text-ink">{a.title}</p>
                    <p className="truncate text-[13px] text-muted">{a.where}</p>
                  </div>
                  {a.action &&
                    (a.action.type === "work" ? (
                      <SheetLink sheet="work" href={sheetHref(saveId, "work", {}, "work")} className="rounded-full bg-accent-soft px-3.5 py-1.5 text-[13.5px] font-semibold text-accent">
                        Work
                      </SheetLink>
                    ) : away ? (
                      <ActionButton action={{ type: "travel", to: a.whereKey }} label="Go" variant="pill" quiet />
                    ) : (
                      <ActionButton action={{ type: "activity", key: a.action.key, targetId: a.action.targetId }} label={a.action.key === "lecture" ? "Attend" : "Go"} variant="pill" />
                    ))}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {v.people.length > 0 && (
        <section aria-labelledby="here">
          <Heading id="here">With you at {v.header.location.name}</Heading>
          <ul className="divide-y divide-line rounded-2xl bg-surface px-4">
            {v.people.map((p) => (
              <PersonRow key={p.id} person={p} saveId={saveId} />
            ))}
          </ul>
        </section>
      )}

      {(v.attention.length > 0 || v.unread.length > 0) && (
        <section aria-labelledby="notes">
          <Heading id="notes">Worth knowing</Heading>
          <ul className="divide-y divide-line rounded-2xl bg-surface px-4">
            {v.unread.map((m, i) => (
              <li key={`m${i}`}>
                <SheetLink sheet="people" href={sheetHref(saveId, "people", { p: m.npcId })} className="flex gap-3 py-3 active:opacity-60">
                  <MessageCircle aria-hidden className="mt-0.5 size-[18px] shrink-0 text-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{m.name}</span>
                    <span className="line-clamp-2 text-[13.5px] text-muted">{m.body}</span>
                  </span>
                  <ChevronRight aria-hidden className="mt-0.5 size-[18px] shrink-0 text-line-strong" />
                </SheetLink>
              </li>
            ))}
            {v.attention.map((a) => {
              const body = (
                <>
                  <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", TONE[a.tone])} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{a.title}</span>
                    <span className="block text-[13.5px] leading-snug text-muted">{a.detail}</span>
                  </span>
                </>
              );
              return (
                <li key={a.id}>
                  {a.href ? (
                    <Link href={a.href} scroll={false} className="flex gap-3 py-3 active:opacity-60">
                      {body}
                      <ChevronRight aria-hidden className="mt-0.5 size-[18px] shrink-0 text-line-strong" />
                    </Link>
                  ) : (
                    <div className="flex gap-3 py-3">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <SheetLink sheet="time" href={sheetHref(saveId, "time")} className="flex items-center justify-center gap-2 py-2 text-[14.5px] font-medium text-accent">
        <FastForward aria-hidden className="size-4" />
        Skip ahead a week or to the next milestone
      </SheetLink>
    </div>
  );
}
