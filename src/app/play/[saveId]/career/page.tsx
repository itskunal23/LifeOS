import { Check, Minus } from "lucide-react";
import { ActionButton } from "@/components/game/action-button";
import { MajorPicker, RegistrationForm, WorkPanel } from "@/components/game/career-forms";
import { Empty, Meter, SectionTitle } from "@/components/ui/meter";
import { careerView } from "@/features/views";
import { cn } from "@/lib/utils";
import { getGame } from "@/server/game-service";

export const metadata = { title: "Career" };

const KIND = { part_time: "Part-time", internship: "Internship", full_time: "Full-time" } as const;
const APP_STATUS: Record<string, string> = { submitted: "Under review", interviewing: "Interviewing", offered: "Offer", accepted: "Accepted", rejected: "Not selected", withdrawn: "Withdrawn", declined: "Declined" };

export default async function CareerPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params;
  const s = await getGame(saveId);
  const v = careerView(s);
  const edu = v.education;

  return (
    <div className="max-w-[880px] space-y-14">
      <header>
        <p className="eyebrow">Career &amp; education</p>
        <h1 className="mt-2 font-serif text-[36px] leading-tight">What you&apos;re building</h1>
      </header>

      {v.jobs.length > 0 && (
        <section id="work" aria-labelledby="work-h" className="scroll-mt-24 space-y-10">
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
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Meter label="Performance" value={j.performance} />
                    {j.metrics.slice(0, 2).map((m) => (
                      <Meter key={m.key} label={m.label} value={m.value} />
                    ))}
                  </div>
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
                      <div className="mt-3 grid grid-cols-3 gap-4">
                        <Meter label="Rigor" value={j.engagement.rigor} />
                        <Meter label="Deliverables" value={j.engagement.output} />
                        <Meter label="Client trust" value={j.engagement.client_} />
                      </div>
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
        <section id="education" aria-labelledby="edu-h" className="scroll-mt-24 space-y-8">
          <SectionTitle id="edu-h" aside={<span className="font-mono text-[12px] text-muted">{edu.termLabel}</span>}>
            {edu.institution}
          </SectionTitle>
          <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            {[
              ["Major", edu.major ?? "Undeclared"],
              ["GPA", edu.gpa === null ? "-" : edu.gpa.toFixed(2)],
              ["Credits", `${edu.credits} / ${edu.creditsNeeded}`],
              ["Status", edu.status === "graduated" ? `Graduated${edu.honors ? `, ${edu.honors}` : ""}` : `${edu.termsCompleted} terms done`],
            ].map(([k, val]) => (
              <div key={k}>
                <dt className="eyebrow">{k}</dt>
                <dd className="mt-1 font-serif text-[22px] leading-tight">{val}</dd>
              </div>
            ))}
          </dl>

          {edu.enrollments.length > 0 && (
            <div>
              <p className="eyebrow mb-1">This term</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[13.5px]">
                  <thead className="text-[11.5px] text-muted">
                    <tr className="border-b border-line">
                      <th className="py-2 font-normal">Course</th>
                      <th className="py-2 font-normal">Schedule</th>
                      <th className="py-2 text-right font-normal">Understanding</th>
                      <th className="py-2 text-right font-normal">Attendance</th>
                      <th className="py-2 text-right font-normal">Coursework</th>
                      <th className="py-2 text-right font-normal">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {edu.enrollments.map((e) => (
                      <tr key={e.id}>
                        <td className="py-2.5">
                          <span className="font-mono text-[12px] text-muted">{e.code}</span> {e.title}
                        </td>
                        <td className="py-2.5 font-mono text-[12px] text-muted">{e.schedule}</td>
                        <td className="py-2.5 text-right font-mono">{e.mastery}</td>
                        <td className="py-2.5 text-right font-mono">{e.attendance === null ? "-" : `${e.attendance}%`}</td>
                        <td className="py-2.5 text-right font-mono">
                          {e.coursework}%{e.avgMark !== null && <span className="text-faint">, avg {e.avgMark}</span>}
                        </td>
                        <td className="py-2.5 text-right font-mono font-medium">{e.letter ?? "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[12.5px] text-faint">Exams test understanding. Coursework is due every other Friday; study at the library to keep up.</p>
            </div>
          )}

          {edu.graduation && (
            <p className={cn("text-[13.5px]", edu.graduation.eligible ? "text-positive" : "text-muted")}>
              {edu.graduation.eligible ? "You meet every requirement to graduate." : `To graduate: ${edu.graduation.missing.join("; ")}.`}
            </p>
          )}

          {edu.registration && (
            <div className="rounded-lg border border-line bg-surface p-5">
              <p className="eyebrow mb-2">Course registration</p>
              <RegistrationForm options={edu.registration.options} current={edu.registration.current} termLabel={`term ${edu.registration.termIndex + 1}`} />
            </div>
          )}

          {edu.canChangeMajor && (
            <div className="max-w-md">
              <MajorPicker majors={edu.majors} current={edu.majorKey} />
            </div>
          )}

          {edu.transcript.length > 0 && (
            <details className="group">
              <summary className="cursor-pointer text-[13.5px] text-muted hover:text-ink">Transcript ({edu.transcript.length} courses)</summary>
              <ul className="mt-2 grid gap-x-8 sm:grid-cols-2">
                {edu.transcript.map((t) => (
                  <li key={t.id} className="flex justify-between border-b border-line py-1.5 text-[13px]">
                    <span>
                      <span className="font-mono text-[11.5px] text-faint">T{t.termIndex + 1}</span> {t.code} {t.title}
                    </span>
                    <span className="font-mono">{t.letter}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <section id="opportunities" aria-labelledby="opp-h" className="scroll-mt-24">
        <SectionTitle id="opp-h">Opportunities</SectionTitle>
        <ul className="divide-y divide-line">
          {v.opportunities.map((o) => (
            <li key={o.key} className="py-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-muted">
                    {KIND[o.kind]}, {o.track}
                  </p>
                  <h3 className="mt-0.5 text-[17px] font-medium">
                    {o.title} <span className="font-normal text-muted">at {o.org}</span>
                  </h3>
                  <p className="mt-1 max-w-prose text-[13.5px] text-muted">{o.description}</p>
                  <p className="mt-1 font-mono text-[12px] text-ink-soft">{o.pay}</p>
                  {o.checks.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                      {o.checks.map((c) => (
                        <li key={c.label} className={cn("flex items-center gap-1 text-[12.5px]", c.met ? "text-positive" : "text-muted")}>
                          {c.met ? <Check aria-hidden className="size-3" /> : <Minus aria-hidden className="size-3" />}
                          {c.label}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {o.holding ? (
                    <span className="text-[13px] text-accent">Your role</span>
                  ) : o.application && ["submitted", "interviewing", "offered"].includes(o.application.status) ? (
                    <span className="text-[13px] text-accent">{APP_STATUS[o.application.status]}</span>
                  ) : (
                    <ActionButton action={{ type: "apply", positionKey: o.key }} label="Apply" variant="pill" blocked={o.blocked} />
                  )}
                  {o.blocked && !o.holding && !(o.application && ["submitted", "interviewing", "offered"].includes(o.application.status)) && <span className="max-w-[220px] text-right text-[12px] text-caution">{o.blocked}</span>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="applications" aria-labelledby="apps-h" className="scroll-mt-24">
        <SectionTitle id="apps-h">Applications</SectionTitle>
        {v.applications.length === 0 ? (
          <Empty>You haven&apos;t applied anywhere yet. Strong applications come from skills, grades, experience and people who&apos;ll vouch for you.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {v.applications.map((a) => (
              <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-3 py-2.5 text-[14px]">
                <span>
                  {a.title} <span className="text-muted">· {a.org}</span>
                  {a.note && <span className="block text-[12.5px] text-muted">{a.note}</span>}
                </span>
                <span className="font-mono text-[12px] text-muted">
                  {APP_STATUS[a.status] ?? a.status}, {a.applied}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {v.history.length > 0 && (
        <section aria-labelledby="hist-h">
          <SectionTitle id="hist-h">Past roles</SectionTitle>
          <ul className="divide-y divide-line">
            {v.history.map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-3 py-2.5 text-[14px]">
                <span>
                  {h.title} <span className="text-muted">· {h.org}</span>
                </span>
                <span className="font-mono text-[12px] text-muted">{h.range}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="clubs-h">
        <SectionTitle id="clubs-h" aside={<span className="font-mono text-[12px] text-muted">{v.clubs.active.length} / {v.clubs.max}</span>}>
          Clubs
        </SectionTitle>
        {v.clubs.active.length === 0 ? (
          <Empty>You&apos;re not in any clubs. Find them around campus in Explore.</Empty>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-3">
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
      </section>

      <section aria-labelledby="paths-h">
        <SectionTitle id="paths-h">Other paths</SectionTitle>
        <p className="mb-3 text-[13.5px] text-muted">Tech and business careers are fully playable. These paths are being built and aren&apos;t available yet.</p>
        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {v.families
            .filter((f) => !f.available)
            .map((f) => (
              <li key={f.key} className="text-[14px] text-muted">
                <span className="text-ink-soft">{f.name}</span>: {f.note}
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
