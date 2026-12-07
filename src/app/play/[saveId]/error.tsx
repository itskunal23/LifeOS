"use client";
import Link from "next/link";

export default function GameError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-md py-16">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="mt-2 font-serif text-[30px] leading-tight">We couldn&apos;t load this part of your life.</h1>
      <p className="mt-2 text-[14.5px] text-muted">Your progress is saved after every action, so nothing has been lost.</p>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={reset} className="btn-steel rounded-lg px-4 py-2 text-[14px] ">
          Try again
        </button>
        <Link href="/play" className="rounded-md px-4 py-2 text-[14px] text-muted hover:text-ink">
          Your lives
        </Link>
      </div>
    </div>
  );
}
