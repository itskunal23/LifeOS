import Link from "next/link";

/** Shown to guests so they know their lives live only in this browser until they add an email. */
export function GuestBanner({ compact }: { compact?: boolean }) {
  if (compact) {
    return (
      <Link href="/save" className="block border-b border-line bg-accent-soft px-4 py-2 text-center text-[12.5px] text-ink-soft md:hidden">
        Playing as a guest. <span className="font-medium text-accent">Save your progress</span>
      </Link>
    );
  }
  return (
    <div className="rounded-xl border border-line-strong bg-accent-soft p-3 text-[12.5px] leading-snug text-ink-soft">
      <p>You&apos;re playing as a guest. If you clear your browser, this life is gone.</p>
      <Link href="/save" className="btn-steel mt-2.5 block rounded-lg px-3 py-1.5 text-center text-[13px]">
        Save your progress
      </Link>
    </div>
  );
}
