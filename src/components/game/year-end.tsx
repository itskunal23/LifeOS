import Link from "next/link";
import { money } from "./preview";
import { FULL_GAME } from "@/content/products";
import { sheetHref } from "@/lib/sheets";

export interface RecapSummary {
  label: string;
  netWorthChange: number | null;
  friendsFrom: number | null;
  friendsTo: number | null;
  gpa: number | null;
  skillGains: { name: string; delta: number }[];
  highlights: string[];
}

/**
 * The end of the free first year: the player's own year-one recap, then the offer to keep
 * going. Shown when the engine has stopped time at the start of year two.
 */
export function YearEndPanel({ firstName, school, saveId, recap, guest }: { firstName: string; school: string; saveId: string; recap: RecapSummary | null; guest: boolean }) {
  return (
    <section aria-labelledby="year-end" className="rounded-xl border border-line-strong bg-surface p-6 md:p-8">
      <p className="eyebrow">End of year one{recap ? `, ${recap.label}` : ""}</p>
      <h2 id="year-end" className="mt-2 font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[32px]">
        {firstName}&apos;s first year at {school} is done.
      </h2>

      {recap && (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-4">
            <div>
              <dt className="text-[12px] text-muted">GPA</dt>
              <dd className="font-display text-[22px] font-semibold">{recap.gpa === null ? "—" : recap.gpa.toFixed(2)}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Friends</dt>
              <dd className="font-display text-[22px] font-semibold">{recap.friendsTo ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Net worth</dt>
              <dd className="font-display text-[22px] font-semibold">{recap.netWorthChange === null ? "—" : money(recap.netWorthChange, { sign: true })}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Grew most in</dt>
              <dd className="text-[14px]">{recap.skillGains[0] ? `${recap.skillGains[0].name} +${recap.skillGains[0].delta}` : "—"}</dd>
            </div>
          </dl>
          {recap.highlights.length > 0 && (
            <ul className="mt-5 space-y-1 border-t border-line pt-4 text-[14.5px] text-ink-soft">
              {recap.highlights.slice(0, 5).map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          )}
        </>
      )}

      <div className="mt-6 border-t border-line pt-6">
        <p className="max-w-prose text-[15px] text-ink-soft">
          Year two is where it opens up: internships, choosing a major for real, the people you met going their own ways, and eventually graduation and a first job. {FULL_GAME.tagline}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Link href={`/unlock?from=/play/${saveId}`} className="btn-steel rounded-lg px-5 py-3 text-[15px]">
            {guest ? "Save your progress and keep going" : "Keep living this life"}
          </Link>
          <Link href={sheetHref(saveId, "life")} className="text-[14px] text-muted hover:text-ink">
            Read your story so far
          </Link>
        </div>
        <p className="mt-3 text-[12.5px] text-faint">A one-time unlock. Your first year stays saved either way.</p>
      </div>
    </section>
  );
}
