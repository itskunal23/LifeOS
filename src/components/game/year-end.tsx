import Link from "next/link";
import type { TermEndView } from "@/features/views";
import { FULL_GAME } from "@/content/products";
import { sheetHref } from "@/lib/sheets";
import { money } from "./preview";
import { ShareButton } from "./share-button";

/**
 * The end of the free first term, shown like the end of a run: the title you earned, the
 * numbers, the open threads that make you want to know what happens next, and the offer.
 */
export function TermEndPanel({ firstName, school, saveId, v, guest }: { firstName: string; school: string; saveId: string; v: TermEndView; guest: boolean }) {
  return (
    <section aria-labelledby="term-end" className="space-y-5">
      <div className="rarity-legendary rounded-2xl bg-surface p-5 text-center">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">
          {firstName}&apos;s first term at {school}
        </p>
        <h2 id="term-end" className="mt-2 text-[30px] font-bold leading-tight tracking-tight">
          {v.title.name}
        </h2>
        <p className="mt-1 text-[15px] text-ink-soft">{v.title.line}</p>
        <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div>
            <dt className="text-[11.5px] text-muted">GPA</dt>
            <dd className="text-[20px] font-semibold tabular-nums">{v.gpa === null ? "—" : v.gpa.toFixed(2)}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] text-muted">Real friends</dt>
            <dd className="text-[20px] font-semibold tabular-nums">{v.friends}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] text-muted">Cash</dt>
            <dd className="text-[20px] font-semibold tabular-nums">{money(v.cashCents)}</dd>
          </div>
        </dl>
        <p className="mt-4 text-[13.5px] text-muted">
          {v.moments.found} moments found
          {v.moments.legendary > 0 && <span className="rarity-badge-legendary ml-2 rounded-full px-2 py-0.5 font-semibold">★ {v.moments.legendary} legendary</span>}
          {v.moments.rare > 0 && <span className="rarity-badge-rare ml-2 rounded-full px-2 py-0.5 font-semibold">✦ {v.moments.rare} rare</span>}
        </p>
        {v.highlights.length > 0 && (
          <ul className="mt-4 space-y-1 border-t border-line pt-3 text-[14px] text-ink-soft">
            {v.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <ShareButton text={v.shareText} />
        </div>
      </div>

      <div className="rounded-2xl bg-surface p-5">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">To be continued</p>
        <ul className="mt-2 space-y-2 text-[15px] leading-snug">
          {v.cliffhangers.map((c) => (
            <li key={c} className="flex gap-2">
              <span aria-hidden className="text-caution">●</span>
              {c}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[14px] text-ink-soft">Spring term, internships, graduation and life after, and every legendary moment still out there. {FULL_GAME.tagline}</p>
        <div className="mt-5 flex flex-col gap-3">
          <Link href={`/unlock?from=/play/${saveId}`} className="btn-steel flex min-h-12 items-center justify-center rounded-full px-5 text-[16px]">
            {guest ? "Save your progress and keep going" : "Find out what happens next"}
          </Link>
          <Link href="/play/new" className="flex min-h-11 items-center justify-center rounded-full text-[15px] font-medium text-accent active:bg-accent-soft">
            Start a new life: different choices, different luck
          </Link>
          <Link href={sheetHref(saveId, "life")} className="text-center text-[14px] text-muted hover:text-ink">
            Read your story so far
          </Link>
        </div>
        <p className="mt-3 text-center text-[12.5px] text-faint">A one-time unlock. This life stays saved either way.</p>
      </div>
    </section>
  );
}
