import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Check, Circle, CircleDot, X } from "lucide-react";
import { ActionButton } from "@/components/game/action-button";
import { DecisionCard } from "@/components/game/decision-card";
import { PersonRow } from "@/components/game/person-row";
import { StartGuide } from "@/components/game/start-guide";
import { TimeControls } from "@/components/game/time-controls";
import { Empty, SectionTitle } from "@/components/ui/meter";
import { NPC_BY_KEY } from "@/content/npcs";
import { formatDate } from "@/game-engine/time";
import { lifeView, todayView } from "@/features/views";
import { YearEndPanel } from "@/components/game/year-end";
import { universityOf } from "@/content/universities";
import { freeYearOver } from "@/game-engine/access";
import { getAccess } from "@/server/entitlements";
import { cn } from "@/lib/utils";
import { getGame, getHistory, requireUser } from "@/server/game-service";

export const metadata = { title: "Today" };

const STATE_ICON = { done: Check, now: CircleDot, upcoming: Circle, missed: X } as const;
const TONE = { neutral: "border-line", caution: "border-caution/60", negative: "border-negative/60", positive: "border-positive/60" } as const;

export default async function TodayPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params;
  const [s, { user }] = await Promise.all([getGame(saveId), requireUser()]);
  if (freeYearOver(s, await getAccess(user.id))) {
    const recap = lifeView(s, await getHistory(s)).recaps.find((r) => r.year === 1) ?? null;
    return (
      <div className="max-w-[820px]">
        <YearEndPanel firstName={s.character.firstName} school={universityOf(s).shortName} saveId={saveId} recap={recap} guest={!!user.is_anonymous} />
      </div>
    );
  }
  const v = todayView(s);
  const here = v.header.location.key;
  const base = `/play/${saveId}`;

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-10">
        <header>
          <p className="eyebrow">
            {v.header.dateLabel}, {v.header.timeLabel}
          </p>
          <h1 className="mt-2 font-display text-[30px] font-semibold leading-[1.15] tracking-tight md:text-[36px]">{v.objective.title}</h1>
          {v.objective.detail && <p className="mt-2 max-w-prose text-[15px] text-muted">{v.objective.detail}</p>}
          {v.term && (
            <div className="mt-5 max-w-md">
              <div className="flex items-baseline justify-between text-[12.5px]">
                <span className="text-ink-soft">{v.term.label}</span>
                <span className="text-muted">{v.term.next}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label="Term progress" aria-valuenow={Math.round(v.term.value * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full" style={{ width: `${Math.round(v.term.value * 100)}%`, background: "var(--steel)" }} />
              </div>
            </div>
          )}
        </header>

        {s.save.day < 3 && <StartGuide saveId={saveId} firstName={s.character.firstName} />}

        {v.decisions.length > 0 && (
          <section aria-labelledby="decisions" className="space-y-4">
            <SectionTitle id="decisions">Waiting on you</SectionTitle>
            {v.decisions.map((d) => {
              const npc = d.npcKey ? s.npcs.find((n) => n.npcKey === d.npcKey) : null;
              const left = d.expiresDay !== null ? d.expiresDay - s.save.day : null;
              return (
                <DecisionCard
                  key={d.id}
                  ev={d}
                  dateLabel={formatDate(d.day)}
                  expiresLabel={left === null ? null : left <= 0 ? "Decide today" : `${left} day${left === 1 ? "" : "s"} to decide`}
                  from={npc ? `${npc.firstName} ${npc.lastName}` : d.npcKey ? NPC_BY_KEY[d.npcKey]?.firstName ?? null : null}
                />
              );
            })}
          </section>
        )}

        <section aria-labelledby="todo">
          <SectionTitle id="todo" aside={<Link href={`${base}/explore`} className="text-[13px] text-accent hover:underline">See all places</Link>}>
            What you could do
          </SectionTitle>
          {v.suggestions.length === 0 ? (
            <Empty>It&apos;s late and most places are closed. Get some sleep.</Empty>
          ) : (
            <div className="divide-y divide-line">
              {v.suggestions.map((a, i) =>
                a.here && i === 0 ? (
                  <div key={`${a.key}-${a.targetId ?? ""}`} className="relative -mx-1 my-1 rounded-xl border border-accent/40 bg-accent-soft/40 px-4 pt-2">
                    <span className="text-[12px] font-medium text-accent">Suggested</span>
                    <ActionButton action={{ type: "activity", key: a.key, targetId: a.targetId }} label={a.label} description={a.description} preview={a} level={a.level} blocked={a.blocked} className="pt-1" />
                  </div>
                ) : a.here ? (
                  <ActionButton key={`${a.key}-${a.targetId ?? ""}`} action={{ type: "activity", key: a.key, targetId: a.targetId }} label={a.label} description={a.description} preview={a} level={a.level} blocked={a.blocked} />
                ) : (
                  <ActionButton key={`go-${a.locationKey}`} action={{ type: "travel", to: a.locationKey }} label={`Head to ${a.locationName}`} description={`To ${a.label.toLowerCase()}.`} hint={undefined} quiet />
                ),
              )}
            </div>
          )}
        </section>

        <section aria-labelledby="agenda">
          <SectionTitle id="agenda">Today&apos;s schedule</SectionTitle>
          {v.agenda.length === 0 ? (
            <Empty>Nothing scheduled. The day is yours.</Empty>
          ) : (
            <ol className="divide-y divide-line">
              {v.agenda.map((a) => {
                const Icon = STATE_ICON[a.state];
                const away = a.whereKey && a.whereKey !== here;
                return (
                  <li key={a.id} className="flex items-center gap-4 py-3">
                    <span className="w-12 shrink-0 font-mono text-[12px] text-muted">{a.time}</span>
                    <Icon aria-hidden className={cn("size-4 shrink-0", a.state === "done" ? "text-positive" : a.state === "missed" ? "text-negative" : a.state === "now" ? "text-accent" : "text-faint")} />
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-[15px]", a.state === "done" || a.state === "missed" ? "text-muted" : "text-ink")}>{a.title}</p>
                      <p className="text-[12.5px] text-faint">
                        {a.where}
                        {a.state === "missed" && ", missed"}
                        {a.state === "done" && ", done"}
                      </p>
                    </div>
                    {a.action &&
                      (a.action.type === "work" ? (
                        <Link href={`${base}/career#work`} className="rounded-full border border-line-strong px-3 py-1.5 text-[13px] hover:border-accent hover:text-accent">
                          Go to work
                        </Link>
                      ) : away ? (
                        <ActionButton action={{ type: "travel", to: a.whereKey }} label={`Go to ${a.where}`} variant="pill" quiet />
                      ) : (
                        <ActionButton action={{ type: "activity", key: a.action.key, targetId: a.action.targetId }} label={a.action.key === "lecture" ? "Attend" : "Go"} variant="pill" />
                      ))}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <section aria-labelledby="here">
          <SectionTitle id="here">Here at {v.header.location.name}</SectionTitle>
          {v.people.length === 0 ? (
            <Empty>No one you know is around right now.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {v.people.map((p) => (
                <PersonRow key={p.id} person={p} saveId={saveId} />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="time">
          <SectionTitle id="time">Done for today?</SectionTitle>
          <TimeControls routines={v.routines} blockedReason={v.skipBlockedReason} hour={v.header.hour} />
        </section>
      </div>

      <aside className="space-y-8 lg:pt-2">
        <section aria-labelledby="goals">
          <SectionTitle id="goals" aside={<Link href={`${base}/life`} className="text-[13px] text-accent hover:underline">{v.goals.length ? "Change" : "Pick goals"}</Link>}>
            Your goals
          </SectionTitle>
          {v.goals.length === 0 ? (
            <Empty>Pick up to three goals on the My Life tab. They give your days a direction.</Empty>
          ) : (
            <ul className="space-y-3.5">
              {v.goals.map((g) => (
                <li key={g.key}>
                  <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
                    <span className="font-medium">{g.name}</span>
                    <span className="shrink-0 font-display text-[12.5px] font-semibold text-ink-soft">{Math.round(g.progress.value * 100)}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sunken">
                    <div className="h-full rounded-full" style={{ width: `${Math.round(g.progress.value * 100)}%`, background: "var(--steel)" }} />
                  </div>
                  {g.progress.label && <p className="mt-1 text-[12px] text-muted">{g.progress.label}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {v.attention.length > 0 && (
          <section aria-labelledby="attention">
            <SectionTitle id="attention">Needs attention</SectionTitle>
            <ul className="space-y-2">
              {v.attention.map((a) => (
                <li key={a.id} className={cn("border-l-2 py-1 pl-3", TONE[a.tone])}>
                  {a.href ? (
                    <Link href={a.href} className="group block">
                      <p className="flex items-center gap-1 text-[14px] font-medium group-hover:text-accent">
                        {a.title}
                        <ArrowUpRight aria-hidden className="size-3.5 opacity-50" />
                      </p>
                      <p className="text-[12.5px] leading-snug text-muted">{a.detail}</p>
                    </Link>
                  ) : (
                    <>
                      <p className="flex items-center gap-1.5 text-[14px] font-medium">
                        {a.tone === "negative" && <AlertTriangle aria-hidden className="size-3.5 text-negative" />}
                        {a.title}
                      </p>
                      <p className="text-[12.5px] leading-snug text-muted">{a.detail}</p>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {v.unread.length > 0 && (
          <section aria-labelledby="messages">
            <SectionTitle id="messages">New messages</SectionTitle>
            <ul className="space-y-3">
              {v.unread.map((m, i) => (
                <li key={i}>
                  <Link href={`${base}/connect?p=${m.npcId}`} className="block hover:text-accent">
                    <p className="text-[13.5px] font-medium">{m.name}</p>
                    <p className="line-clamp-2 text-[13px] text-muted">{m.body}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="story">
          <SectionTitle id="story" aside={<Link href={`${base}/life`} className="text-[13px] text-accent hover:underline">Read your story</Link>}>
            Lately
          </SectionTitle>
          {v.recentStory.length === 0 ? (
            <Empty>Your story starts now.</Empty>
          ) : (
            <ul className="space-y-2.5">
              {v.recentStory.map((e) => (
                <li key={e.id}>
                  <p className="text-[14.5px] font-medium leading-snug">{e.title}</p>
                  <p className="font-mono text-[11px] text-faint">{e.dateLabel}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
      <div className="fixed inset-x-0 bottom-[calc(62px+env(safe-area-inset-bottom))] z-20 border-t border-line bg-bg/90 px-4 py-2.5 backdrop-blur md:hidden">
        <ActionButton action={{ type: "end_day" }} label={v.header.hour >= 21 ? "Go to sleep" : "End the day"} variant="primary" className="w-full rounded-xl py-3 text-[15px]" />
      </div>
    </div>
  );
}
