import { Layers, Award } from "lucide-react";
import { ActionButton } from "@/components/game/action-button";
import { money } from "@/components/game/preview";
import { TransferForm } from "@/components/game/transfer-form";
import { Empty, SectionTitle } from "@/components/ui/meter";
import { lifeView } from "@/features/views";
import { identityView } from "@/features/identity";
import { countryList } from "@/content/countries";
import { IdentityEditor } from "@/components/identity/identity-editor";
import { formatDate } from "@/game-engine/time";
import { momentsFound } from "@/game-engine/events";
import { cn } from "@/lib/utils";
import { getGame, getHistory, requireUser } from "@/server/game-service";
import Link from "next/link";
import { freeTierOver } from "@/game-engine/access";
import { getAccess } from "@/server/entitlements";

const CATEGORY_MARK: Record<string, string> = { education: "bg-accent", career: "bg-caution", relationships: "bg-negative", money: "bg-positive", life: "bg-ink-soft", health: "bg-positive" };
const ACCOUNT_LABEL: Record<string, string> = { checking: "Checking", savings: "Savings", credit: "Credit card", student_loan: "Student loan" };

/** Who you are, your story, goals and money. Rendered inside the "life" sheet. */
export async function LifePanel({ saveId }: { saveId: string }) {
  const [s, { user }] = await Promise.all([getGame(saveId), requireUser()]);
  const friends = s.relationships.filter((r) => r.metDay != null && r.closeness >= 20).length;
  const history = await getHistory(s);
  const yearOneDone = freeTierOver(s, await getAccess(user.id));
  const v = lifeView(s, history);
  const who = identityView(s.character);
  const checking = v.money.accounts.find((a) => a.kind === "checking")?.balanceCents ?? 0;
  const savings = v.money.accounts.find((a) => a.kind === "savings")?.balanceCents ?? 0;
  const moments = momentsFound(s);
  const totalMoments = moments.total.common + moments.total.rare + moments.total.legendary;
  const debt = v.money.accounts.filter((a) => a.kind === "credit" || a.kind === "student_loan").reduce((sum, a) => sum + Math.min(0, a.balanceCents), 0);
  // Your strongest few skills tell the story; the rest are a tap away.
  const skills = [...v.skills].sort((a, b) => b.level - a.level);
  const skillRow = (sk: (typeof skills)[number]) => (
    <li key={sk.key} title={sk.description}>
      <div className="flex items-baseline justify-between text-[13.5px]">
        <span>{sk.name}</span>
        <span className="font-mono text-[13px]">{sk.level}</span>
      </div>
      <div className="mt-1 h-1 rounded-full bg-sunken">
        <div className="h-full rounded-full bg-accent" style={{ width: `${sk.level}%` }} />
      </div>
    </li>
  );

  return (
    <div className="grid gap-x-14 gap-y-10 @4xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-10">
        {/* The headline numbers of a life, then the story; the profile waits at the bottom. */}
        <dl className="grid grid-cols-3 gap-2 rounded-2xl bg-surface px-3 py-3 text-center">
          <div>
            <dt className="text-[11.5px] text-muted">Net worth</dt>
            <dd className={cn("mt-0.5 text-[16px] font-semibold tabular-nums", v.money.netWorthCents < 0 && "text-negative")}>{money(v.money.netWorthCents)}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] text-muted">Friends</dt>
            <dd className="mt-0.5 text-[16px] font-semibold tabular-nums">{friends}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] text-muted">Achievements</dt>
            <dd className="mt-0.5 text-[16px] font-semibold tabular-nums">{v.achievements.length}</dd>
          </div>
        </dl>

        <section id="goals" aria-labelledby="goals-h" className="scroll-mt-24">
          <SectionTitle id="goals-h" aside={<span className="font-mono text-[12px] text-muted">{v.goals.active.length} / {v.goals.max}</span>}>
            Goals
          </SectionTitle>
          {v.goals.active.length === 0 && <p className="text-[13.5px] text-muted">No active goals. Pick one to steer toward.</p>}
          <ul className="space-y-4">
            {v.goals.active.map((g) => (
              <li key={g.key}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[14px] font-medium">{g.name}</p>
                  <ActionButton action={{ type: "goal", goalKey: g.key, adopt: false }} label="Drop" variant="ghost" quiet className="-mr-2 -mt-1 px-2 py-0.5 text-[12px]" />
                </div>
                <p className="text-[12.5px] text-muted">{g.description}</p>
                <div className="mt-1.5 h-1 rounded-full bg-sunken">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(g.progress.value * 100)}%` }} />
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-faint">{g.progress.label}</p>
              </li>
            ))}
          </ul>
          {v.goals.available.length > 0 && v.goals.active.length < v.goals.max && (
            <details className="mt-4">
              <summary className="cursor-pointer text-[13px] text-accent">Choose a goal</summary>
              <ul className="mt-2 divide-y divide-line">
                {v.goals.available.map((g) => (
                  <li key={g.key}>
                    <ActionButton action={{ type: "goal", goalKey: g.key, adopt: true }} label={g.name} description={g.description} />
                  </li>
                ))}
              </ul>
            </details>
          )}
          {v.goals.completed.length > 0 && (
            <ul className="mt-4 space-y-1 border-t border-line pt-3 text-[13px] text-muted">
              {v.goals.completed.map((g) => (
                <li key={g.key}>
                  ✓ {g.name} <span className="font-mono text-[11px] text-faint">{g.dateLabel}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="moments-h">
          <SectionTitle id="moments-h" aside={<span className="font-mono text-[12px] text-muted">{moments.found.length} / {totalMoments}</span>}>
            Moments found
          </SectionTitle>
          <p className="text-[13px] text-muted">
            Anything can happen. {moments.count.legendary} of {moments.total.legendary} legendary, {moments.count.rare} of {moments.total.rare} rare, {moments.count.common} of {moments.total.common} common.
          </p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {[...moments.found]
              .sort((a, b) => ["legendary", "rare", "common"].indexOf(a.rarity) - ["legendary", "rare", "common"].indexOf(b.rarity) || b.day - a.day)
              .map((m) => (
                <li key={m.key} className={cn("rounded-full px-2.5 py-1 text-[12.5px] font-medium", m.rarity === "legendary" ? "rarity-badge-legendary" : m.rarity === "rare" ? "rarity-badge-rare" : "bg-sunken text-ink-soft")}>
                  {m.rarity === "legendary" ? "★ " : m.rarity === "rare" ? "✦ " : ""}
                  {m.title}
                </li>
              ))}
            {Array.from({ length: Math.min(6, totalMoments - moments.found.length) }, (_, i) => (
              <li key={`locked-${i}`} aria-hidden className="rounded-full border border-dashed border-line-strong px-2.5 py-1 text-[12.5px] text-faint">
                ???
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="story-h">
          <SectionTitle id="story-h">My Story</SectionTitle>
          {v.timeline.length === 0 ? (
            <Empty>Nothing written yet.</Empty>
          ) : (
            <ol className="space-y-10">
              {v.timeline
                .slice()
                .reverse()
                .map((chapter) => (
                  <li key={chapter.age} className="grid gap-x-6 @md:grid-cols-[72px_minmax(0,1fr)]">
                    <p className="font-serif text-[40px] leading-none text-faint @md:text-right" aria-label={`Age ${chapter.age}`}>
                      {chapter.age}
                    </p>
                    <ol className="mt-3 space-y-4 border-l border-line pl-5 @md:mt-1">
                      {chapter.entries
                        .slice()
                        .reverse()
                        .map((e) => (
                          <li key={e.id} className="relative">
                            <span aria-hidden className={cn("absolute -left-[24.5px] top-2 size-2 rounded-full", CATEGORY_MARK[e.category] ?? "bg-faint", e.significance >= 3 && "size-2.5 -left-[25.5px]")} />
                            <p className="font-mono text-[11px] text-faint">{e.dateLabel}</p>
                            <p className={cn("font-serif leading-snug", e.significance >= 3 ? "text-[21px]" : "text-[17px]")}>{e.title}</p>
                            {e.body && e.significance >= 2 && <p className="mt-0.5 max-w-prose text-[14px] leading-relaxed text-muted">{e.body}</p>}
                          </li>
                        ))}
                    </ol>
                  </li>
                ))}
            </ol>
          )}
        </section>

        {v.recaps.length > 0 && (
          <section aria-labelledby="recap-h">
            <SectionTitle id="recap-h">Year in review</SectionTitle>
            {yearOneDone && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line-strong bg-surface p-5">
                <p className="max-w-md text-[14.5px] text-ink-soft">Your free first term is complete. Unlock the full game to see where {s.character.firstName}&apos;s life goes next.</p>
                <Link href={`/unlock?from=/play/${saveId}`} className="btn-steel rounded-lg px-4 py-2.5 text-[14px]">
                  {user.is_anonymous ? "Save and keep going" : "Keep living this life"}
                </Link>
              </div>
            )}
            <ul className="space-y-8">
              {v.recaps.map((r) => (
                <li key={r.year} className="rounded-lg border border-line bg-surface p-5">
                  <p className="eyebrow">
                    Year {r.year}, {r.label}
                  </p>
                  <p className="mt-1 font-serif text-[22px]">
                    {r.titleFrom && r.titleTo && r.titleFrom !== r.titleTo ? `From ${r.titleFrom.toLowerCase()} to ${r.titleTo.toLowerCase()}` : r.titleTo ?? "A year lived"}
                  </p>
                  <dl className="mt-4 grid grid-cols-2 gap-4 @md:grid-cols-4">
                    <div>
                      <dt className="text-[11.5px] text-muted">Net worth</dt>
                      <dd className="font-mono text-[15px]">{r.netWorthChange === null ? "-" : money(r.netWorthChange, { sign: true })}</dd>
                    </div>
                    <div>
                      <dt className="text-[11.5px] text-muted">Friends</dt>
                      <dd className="font-mono text-[15px]">{r.friendsFrom === null || r.friendsTo === null ? "-" : `${r.friendsFrom} → ${r.friendsTo}`}</dd>
                    </div>
                    <div>
                      <dt className="text-[11.5px] text-muted">GPA</dt>
                      <dd className="font-mono text-[15px]">{r.gpa === null || r.gpa === undefined ? "-" : r.gpa.toFixed(2)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11.5px] text-muted">Grew most in</dt>
                      <dd className="text-[14px]">{r.skillGains.length ? r.skillGains.map((g) => `${g.name} +${g.delta}`).join(", ") : "-"}</dd>
                    </div>
                  </dl>
                  {r.highlights.length > 0 && (
                    <ul className="mt-4 space-y-1 border-t border-line pt-3 text-[14px] text-ink-soft">
                      {r.highlights.slice(0, 6).map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section id="money" aria-labelledby="money-h" className="scroll-mt-24 space-y-5">
          <SectionTitle id="money-h">Money</SectionTitle>
          {/* Cash is what matters day to day; other accounts only show up once they hold something. */}
          <dl className="grid grid-cols-2 gap-5">
            <div>
              <dt className="text-[12px] text-muted">Cash</dt>
              <dd className={cn("font-mono text-[18px]", checking + savings < 0 && "text-negative")}>{money(checking + savings)}</dd>
            </div>
            {debt < 0 && (
              <div>
                <dt className="text-[12px] text-muted">You owe</dt>
                <dd className="font-mono text-[18px] text-negative">{money(-debt)}</dd>
              </div>
            )}
          </dl>
          <details>
            <summary className="cursor-pointer text-[13px] text-accent">Accounts and transactions</summary>
            <div className="mt-3 space-y-5">
          <dl className="grid grid-cols-2 gap-5 @md:grid-cols-4">
            {v.money.accounts.filter((a) => a.kind === "checking" || a.balanceCents !== 0).map((a) => (
              <div key={a.kind}>
                <dt className="text-[12px] text-muted">{ACCOUNT_LABEL[a.kind] ?? a.name}</dt>
                <dd className={cn("font-mono text-[15px]", a.balanceCents < 0 && "text-negative")}>{money(a.balanceCents)}</dd>
              </div>
            ))}
          </dl>
          <TransferForm checkingCents={checking} savingsCents={savings} />
          <div>
            <p className="eyebrow mb-1">Recent transactions</p>
            {v.money.transactions.length === 0 ? (
              <Empty>No transactions yet.</Empty>
            ) : (
              <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
                {v.money.transactions.map((t) => (
                  <li key={t.id} className="flex items-baseline justify-between gap-4 py-2 text-[13.5px]">
                    <span className="min-w-0">
                      <span className="block truncate">{t.description}</span>
                      <span className="font-mono text-[11px] text-faint">
                        {formatDate(t.day, { year: true })}, {ACCOUNT_LABEL[t.accountKind]}
                      </span>
                    </span>
                    <span className={cn("shrink-0 font-mono", t.amountCents > 0 ? "text-positive" : "text-ink-soft")}>{money(t.amountCents, { sign: true, exact: true })}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
            </div>
          </details>
        </section>
        <details className="group rounded-2xl bg-surface px-4">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-[15px] font-medium [&::-webkit-details-marker]:hidden">
            Profile and where you&apos;re from
            <span className="text-muted transition-transform group-open:rotate-90">›</span>
          </summary>
          <div className="pb-4">
        <div>
          <h2 className="text-[20px] font-bold leading-tight tracking-tight">{v.profile.name}</h2>
          <p className="mt-1 text-[14px] text-muted">
            {v.profile.age}, {v.profile.status}, lives at {v.profile.home}
          </p>
          <p className="mt-3 max-w-prose text-[14px] text-ink-soft">
            {v.profile.background}. {v.profile.backgroundSummary}
          </p>
          {v.profile.interests.length > 0 && <p className="mt-1 text-[13px] text-muted">Into {v.profile.interests.join(", ").toLowerCase()}.</p>}
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-[14px]">
            {who.nationality && (
              <div>
                <dt className="text-[12px] text-muted">Nationality</dt>
                <dd>
                  <span aria-hidden>{who.nationality.flag} </span>
                  {who.nationality.name}
                </dd>
              </div>
            )}
            {who.hometown && (
              <div>
                <dt className="text-[12px] text-muted">Grew up in</dt>
                <dd>{who.hometown}</dd>
              </div>
            )}
            {who.culturalBackground.length > 0 && (
              <div>
                <dt className="text-[12px] text-muted">Cultural background</dt>
                <dd>{who.culturalBackground.join(", ")}</dd>
              </div>
            )}
          </dl>
          <div className="mt-3">
            <IdentityEditor saveId={saveId} initial={who.value} countries={countryList()} />
          </div>
        </div>
          </div>
        </details>
      </div>

      <aside className="space-y-12">
        <section aria-labelledby="skills-h">
          <SectionTitle id="skills-h">Skills</SectionTitle>
          <ul className="space-y-3">{skills.slice(0, 4).map(skillRow)}</ul>
          {skills.length > 4 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-[13px] text-accent">All skills</summary>
              <ul className="mt-3 space-y-3">{skills.slice(4).map(skillRow)}</ul>
            </details>
          )}
        </section>

        <section aria-labelledby="ach-h">
          <SectionTitle id="ach-h">Achievements</SectionTitle>
          {v.achievements.length === 0 ? (
            <Empty>None yet. They come from living, not grinding.</Empty>
          ) : (
            <ul className="space-y-3">
              {v.achievements.map((a) => (
                <li key={a.key} className="flex gap-3">
                  <Award aria-hidden className="mt-0.5 size-4 shrink-0 text-caution" />
                  <div>
                    <p className="text-[14px] font-medium">{a.name}</p>
                    <p className="text-[12.5px] text-muted">{a.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <Link href="/play" className="flex min-h-12 items-center justify-between rounded-2xl bg-surface px-4 text-[15px] font-medium text-accent">
          Your other lives
          <Layers aria-hidden className="size-[18px]" />
        </Link>
      </aside>
    </div>
  );
}
