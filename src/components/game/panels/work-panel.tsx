import { Check, Lock, X } from "lucide-react";
import { ActionButton } from "@/components/game/action-button";
import { DirectionPicker, MajorPicker, Registration, WorkPanel } from "@/components/game/career-forms";
import { Meter, SectionTitle } from "@/components/ui/meter";
import { careerView } from "@/features/views";
import { JumpBar } from "./jump-bar";
import { cn } from "@/lib/utils";
import { getGame } from "@/server/game-service";

const KIND = { part_time: "Part-time", internship: "Internship", full_time: "Full-time" } as const;
const APP_STATUS: Record<string, string> = { submitted: "Under review", interviewing: "Interviewing", offered: "Offer", accepted: "Accepted", rejected: "Not selected", withdrawn: "Withdrawn", declined: "Declined" };

/** School and work: courses, major, jobs and applications. Rendered inside the "work" sheet. */
export async function WorkSchoolPanel({ saveId }: { saveId: string }) {
  const s = await getGame(saveId);
  const v = careerView(s);
  const edu = v.education;
  const actionable = (o: OpportunityView) => !o.blocked || o.holding || !!o.application;
  const open = v.opportunities.filter(actionable);
  const now = open.slice(0, 3);
  const rest = [...open.slice(3), ...v.opportunities.filter((o) => !actionable(o))];

  return (
    <div className="space-y-8">
      <JumpBar
        items={[
          ...(v.jobs.length ? [{ id: "work", label: "Work" }] : []),
          ...(edu ? [{ id: "education", label: "Classes" }] : []),
          { id: "opportunities", label: "Jobs" },
          ...(v.applications.length ? [{ id: "applications", label: "Applications" }] : []),
        ]}
      />
      <DirectionPicker current={v.direction} note={v.direction?.note ?? null} options={v.directions} />

      {v.jobs.length > 0 && (
        <section id="work" aria-labelledby="work-h" className="scroll-mt-36 space-y-10">
          <SectionTitle id="work-h">Work</SectionTitle>
          {v.jobs.map((j) => (
            <article key={j.id} className="space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h3 className="font-serif text-[26px] leading-tight">{j.title}</h3>
                  <p className="text-[14px] text-muted">
                    {j.org}, {KIND[j.kind]}, {j.payLabel}
                    {j.manager && `, Manager: ${j.manager}`}
                  </p>
                </div>
                {j.status === "pending" && <span className="rounded-full bg-accent-soft px-3 py-1 text-[12.5px] text-accent">Starts {j.startLabel}</span>}
              </div>
              <p className="max-w-prose text-[14px] text-ink-soft">{j.summary}</p>

              {j.status === "active" && (
                <>
                  <Meter label="Performance" value={j.performance} />
                  {j.sprint && (
                    <div className="rounded-md border border-line bg-surface p-4">
                      <p className="eyebrow">Current sprint</p>
                      <p className="mt-1 font-mono text-[14px]">
                        {j.sprint.delivered} / {j.sprint.commit} points, {j.sprint.daysLeft} days left
                      </p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sunken">
                        <div className="h-full bg-accent" style={{ width: `${Math.min(100, (j.sprint.delivered / Math.max(1, j.sprint.commit)) * 100)}%` }} />
                      </div>
                    </div>
                  )}
                  {j.engagement && (
                    <div className="rounded-md border border-line bg-surface p-4">
                      <p className="eyebrow">Engagement, {j.engagement.client}</p>
                      <p className="mt-1 text-[13px] text-muted">{j.engagement.daysLeft} days to the final presentation. Clients judge you on your weakest area.</p>
                      {/* Only the weakest area decides the outcome, so that's the one meter worth showing. */}
                      {(() => {
                        const weakest = [
                          { label: "Rigor", value: j.engagement.rigor },
                          { label: "Deliverables", value: j.engagement.output },
                          { label: "Client trust", value: j.engagement.client_ },
                        ].sort((a, b) => a.value - b.value)[0]!;
                        return <Meter label={`Weakest: ${weakest.label}`} value={weakest.value} className="mt-3" />;
                      })()}
                    </div>
                  )}
                  <div>
                    <p className="eyebrow mb-1">{j.mechanic === "shift" ? "Pick up a shift" : "Today's focus"}</p>
                    <WorkPanel careerId={j.id} focuses={j.focuses} blocked={j.canWorkNow} partTime={j.kind === "part_time"} />
                  </div>
                  {j.nextLevel && (
                    <p className="text-[13.5px] text-muted">
                      Next: <span className="text-ink-soft">{j.nextLevel}</span>
                      {j.promotionMissing.length > 0 ? `. Still needs ${j.promotionMissing.join(", ")}.` : ". You're eligible at your next review."}
                    </p>
                  )}
                  {j.reviews.length > 0 && (
                    <div>
                      <p className="eyebrow mb-1">Reviews</p>
                      <ul className="divide-y divide-line">
                        {j.reviews.map((r, i) => (
                          <li key={i} className="py-2 text-[13.5px]">
                            <span className="font-mono text-[11.5px] text-faint">{r.dateLabel}</span> <span className="font-medium">{r.rating}</span>: <span className="text-muted">{r.note}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                    {j.kind === "full_time" && (
                      <ActionButton action={{ type: "personal_day", careerId: j.id }} label="Take a personal day" variant="ghost" description="Rest and recover. Too many will be noticed." />
                    )}
                    <ActionButton
                      action={{ type: "quit", careerId: j.id }}
                      label={j.kind === "internship" ? "Leave the internship" : "Resign"}
                      variant="ghost"
                      level="life"
                      confirmTitle={`Leave ${j.org}?`}
                      confirmBody="You'll lose this income and your manager will remember how you left."
                    />
                  </div>
                </>
              )}
            </article>
          ))}
        </section>
      )}

      {edu && (
        <section id="education" aria-labelledby="edu-h" className="scroll-mt-36 space-y-4">
          <SectionTitle id="edu-h" aside={<span className="text-[12.5px] text-muted">{edu.termLabel}</span>}>
            {edu.institution}
          </SectionTitle>
          <dl className="grid grid-cols-3 gap-2 card px-3 py-3 text-center">
            {[
              ["GPA", edu.gpa === null ? "–" : edu.gpa.toFixed(2)],
              ["Credits", `${edu.credits}/${edu.creditsNeeded}`],
              ["Terms", edu.status === "graduated" ? "Done" : String(edu.termsCompleted)],
            ].map(([k, val]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[11.5px] text-muted">{k}</dt>
                <dd className="mt-0.5 truncate text-[15px] font-semibold">{val}</dd>
              </div>
            ))}
          </dl>

          {edu.registration && <Registration options={edu.registration.options} current={edu.registration.current} recommended={edu.registration.recommended} termLabel={`term ${edu.registration.termIndex + 1}`} listedBelow={edu.enrollments.some((e) => e.termIndex === edu.registration!.termIndex)} />}

          {edu.enrollments.length > 0 && (
            <div>
              <p className="eyebrow mb-1 px-1">This term</p>
              <ul className="divide-y divide-line card px-4">
                {edu.enrollments.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold leading-snug">
                        <span className="mr-1 rounded-md bg-study-soft px-1.5 text-[11.5px] font-extrabold text-study">{e.code}</span>
                        {e.title}
                      </span>
                      <span className="mt-0.5 block text-[12.5px] font-semibold text-muted">
                        {e.schedule}, coursework {e.coursework}%{e.attendance !== null && `, attended ${e.attendance}%`}
                      </span>
                    </span>
                    {e.letter ? (
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-outline bg-money font-hand text-[18px] font-bold text-[#2b2140]" aria-label={`Grade ${e.letter}`}>
                        {e.letter}
                      </span>
                    ) : (
                      // How well you know the material, as a ring that fills up: exams test this.
                      <span className="relative size-11 shrink-0" role="meter" aria-label={`Understanding of ${e.code}`} aria-valuenow={e.mastery} aria-valuemin={0} aria-valuemax={100}>
                        <svg viewBox="0 0 44 44" className="size-full -rotate-90" aria-hidden>
                          <circle cx="22" cy="22" r="18" fill="var(--surface)" stroke="var(--sunken)" strokeWidth="6" />
                          <circle cx="22" cy="22" r="18" fill="none" stroke="var(--life-study)" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(Math.max(0, Math.min(100, e.mastery)) / 100) * 113.1} 113.1`} className="transition-[stroke-dasharray] duration-700" />
                        </svg>
                        <span aria-hidden className="absolute inset-0 flex items-center justify-center text-[12.5px] font-extrabold tabular-nums">{e.mastery}</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 px-1 text-[12.5px] text-muted">The ring shows how well you know each course. Exams test it, and coursework is due every other Friday.</p>
            </div>
          )}

          {edu.graduation && edu.termsCompleted >= 4 && (
            <p className={cn("px-1 text-[13.5px]", edu.graduation.eligible ? "text-positive" : "text-muted")}>
              {edu.graduation.eligible ? "You meet every requirement to graduate." : `To graduate: ${edu.graduation.missing.join("; ")}.`}
            </p>
          )}

          {(edu.canChangeMajor || edu.transcript.length > 0) && (
            <div className="divide-y divide-line card px-4">
              {edu.canChangeMajor && (
                <details className="group py-1">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-[15px] font-medium [&::-webkit-details-marker]:hidden">
                    <span>
                      Major: <span className="font-normal text-muted">{edu.major ?? "Undeclared"}</span>
                    </span>
                    <span className="flex items-center gap-1 text-[14px] font-normal text-accent">
                      {edu.majorKey ? "Change" : "Declare"}
                      <span className="transition-transform group-open:rotate-90">›</span>
                    </span>
                  </summary>
                  <div className="pb-3">
                    <MajorPicker majors={edu.majors} current={edu.majorKey} />
                  </div>
                </details>
              )}
              {edu.transcript.length > 0 && (
                <details className="group py-1">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-[15px] font-medium [&::-webkit-details-marker]:hidden">
                    Transcript ({edu.transcript.length} courses)
                    <span className="text-muted transition-transform group-open:rotate-90">›</span>
                  </summary>
                  <ul className="pb-3">
                    {edu.transcript.map((t) => (
                      <li key={t.id} className="flex justify-between border-b border-line py-1.5 text-[13px] last:border-0">
                        <span className="min-w-0 truncate">
                          <span className="text-[11.5px] text-faint">T{t.termIndex + 1}</span> {t.code} {t.title}
                        </span>
                        <span className="font-semibold">{t.letter}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
        </section>
      )}

      <section id="opportunities" aria-labelledby="opp-h" className="scroll-mt-36">
        <SectionTitle id="opp-h">Opportunities</SectionTitle>
        {/* What you can act on now leads; everything you can't apply for yet waits behind one tap. */}
        {now.length === 0 ? (
          <p className="px-1 py-2 text-[14px] text-muted">Nothing you can apply for right now.</p>
        ) : (
          <ul className="space-y-2">{now.slice(0, 3).map((o) => <Opportunity key={o.key} o={o} />)}</ul>
        )}
        {rest.length > 0 && (
          <details className="group mt-2">
            <summary className="flex min-h-11 cursor-pointer list-none items-center px-1 text-[14.5px] font-medium text-accent [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">{rest.length} more openings</span>
              <span className="hidden group-open:inline">Fewer openings</span>
            </summary>
            <ul className="space-y-2">{rest.map((o) => <Opportunity key={o.key} o={o} />)}</ul>
          </details>
        )}
      </section>

      {v.applications.length > 0 && (
        <section id="applications" aria-labelledby="apps-h" className="scroll-mt-36">
          <SectionTitle id="apps-h">Applications</SectionTitle>
          <ul className="divide-y divide-line card px-4">
            {v.applications.map((a) => (
              <li key={a.id} className="py-2.5 text-[14px]">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">
                    {a.title} <span className="font-normal text-muted">at {a.org}</span>
                  </span>
                  <span className="shrink-0 text-[12.5px] text-muted">{APP_STATUS[a.status] ?? a.status}</span>
                </span>
                {a.note && <span className="block text-[12.5px] text-muted">{a.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(v.history.length > 0 || v.clubs.active.length > 0) && (
        <details className="group card px-4">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-[15px] font-medium [&::-webkit-details-marker]:hidden">
            Clubs and past roles
            <span className="text-muted transition-transform group-open:rotate-90">›</span>
          </summary>
          <div className="space-y-4 pb-4">
            {v.clubs.active.length > 0 && (
              <ul className="space-y-3">
                {v.clubs.active.map((c) => (
                  <li key={c.key}>
                    <p className="text-[14.5px] font-medium">
                      {c.name}
                      {c.officer && <span className="ml-1.5 text-[11.5px] text-accent">Officer</span>}
                    </p>
                    <Meter label="Standing" value={c.standing} className="mt-1" />
                  </li>
                ))}
              </ul>
            )}
            {v.history.length > 0 && (
              <ul className="divide-y divide-line">
                {v.history.map((h) => (
                  <li key={h.id} className="flex flex-wrap justify-between gap-3 py-2 text-[14px]">
                    <span>
                      {h.title} <span className="text-muted">at {h.org}</span>
                    </span>
                    <span className="text-[12px] text-muted">{h.range}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

type OpportunityView = ReturnType<typeof careerView>["opportunities"][number];

function Opportunity({ o }: { o: OpportunityView }) {
  const live = o.application && ["submitted", "interviewing", "offered"].includes(o.application.status);
  return (
    <li className="card p-4">
      <p className="text-[12px] text-muted">
        {KIND[o.kind]}, {o.track}, {o.pay}
      </p>
      <h3 className="mt-0.5 text-[16px] font-semibold leading-snug">
        {o.title} <span className="font-normal text-muted">at {o.org}</span>
      </h3>
      <p className="mt-1 text-[13.5px] leading-snug text-muted">{o.description}</p>
      {o.checks.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
          {o.checks.map((c) => (
            <li key={c.label} className={cn("flex items-center gap-1 text-[12.5px]", c.met ? "text-positive" : "text-caution")}>
              {c.met ? <Check aria-hidden className="size-3" /> : <X aria-hidden className="size-3" />}
              <span className="sr-only">{c.met ? "Met: " : "Not yet: "}</span>
              {c.label}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-center gap-3">
        {o.holding ? (
          <span className="text-[13.5px] font-medium text-accent">Your role</span>
        ) : live ? (
          <span className="text-[13.5px] font-medium text-accent">{APP_STATUS[o.application!.status]}</span>
        ) : (
          o.blocked ? (
            // A button you can't press is noise: say when it opens instead.
            <span className="flex min-w-0 items-start gap-1.5 text-[13px] leading-snug text-muted">
              <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {o.blocked}
            </span>
          ) : (
            <ActionButton action={{ type: "apply", positionKey: o.key }} label="Apply" variant="pill" className="min-h-11 px-5" />
          )
        )}
      </div>
    </li>
  );
}
