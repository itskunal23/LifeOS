import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/logo";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { startAsGuest } from "@/app/actions";

const ERRORS: Record<string, string> = {
  busy: "Too many new games from this connection. Wait a minute and try again.",
  guest: "We couldn't start a game just now. Please try again.",
};

/** One screen: what this is, one way in, and a glimpse of a real decision. */
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  let signedIn = false;
  if (isSupabaseConfigured()) {
    const { data } = await (await createClient()).auth.getUser();
    signedIn = !!data.user;
  }
  const cta = "btn-steel inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full px-8 text-[17px] sm:w-auto";

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1080px] flex-col px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] md:px-8">
      <header className="flex h-12 items-center justify-between">
        <Logo />
        {!signedIn && (
          <Link href="/signin" className="-mr-2 flex min-h-11 items-center px-2 text-[15px] font-medium text-accent">
            Sign in
          </Link>
        )}
      </header>

      <main className="grid flex-1 content-center items-center gap-5 py-2 md:grid-cols-[1.1fr_1fr] md:gap-14">
        <div>
          <h1 className="text-[clamp(2.1rem,9vw,4rem)] font-bold leading-[1.04] tracking-[-0.025em]">Start at eighteen. See where life takes you.</h1>
          <p className="mt-3 max-w-[30rem] text-[17px] leading-snug text-ink-soft md:mt-5 md:text-[19px]">
            Make choices, find your people, chase your luck. Everyone you meet remembers what you did, and anything can happen.
          </p>
          <div className="mt-5 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-4">
            {signedIn ? (
              <Link href="/play" className={cta}>
                Continue your life <ArrowRight aria-hidden className="size-5" />
              </Link>
            ) : (
              <form action={startAsGuest}>
                <button type="submit" className={cta}>
                  Start your life <ArrowRight aria-hidden className="size-5" />
                </button>
              </form>
            )}
            {!signedIn && <span className="text-center text-[13.5px] text-muted sm:text-left">Your first term is free. No sign-up.</span>}
          </div>
          {error && ERRORS[error] && (
            <p role="alert" className="mt-3 text-[14px] text-negative">
              {ERRORS[error]}
            </p>
          )}
        </div>

        <figure aria-label="An example decision from the first week" className="mx-auto w-full max-w-[360px]">
          <div className="rounded-[22px] bg-surface p-3.5 shadow-raised">
            <div className="flex items-center gap-2.5 px-1">
              <span aria-hidden className="inline-flex size-9 items-center justify-center rounded-full bg-accent text-[13px] font-semibold text-white">
                AM
              </span>
              <p className="min-w-0 flex-1 text-[13px] leading-tight">
                <span className="block font-semibold">Ava Mendes, 18</span>
                <span className="text-muted">Thursday, 11pm · Wexler Hall</span>
              </p>
            </div>
            <div className="mt-2.5 rounded-2xl bg-raised p-3">
              <p className="text-[16px] font-semibold leading-snug">Theo knocks on your door.</p>
              <p className="mt-1 text-[14px] leading-snug text-ink-soft">He&apos;s failing Calculus and hasn&apos;t told anyone. Will you look at his problem set?</p>
              <div aria-hidden className="mt-3 grid gap-1.5 text-[14px] font-medium">
                <span className="rounded-xl bg-accent-soft px-3 py-2 text-accent">Stay up and work through it</span>
                <span className="rounded-xl bg-sunken px-3 py-2 text-ink-soft">Point him to office hours</span>
              </div>
            </div>
          </div>
        </figure>
      </main>

      <footer className="text-center text-[11.5px] text-faint md:text-left">Every person, company, university and place in LifeOS is made up.</footer>
    </div>
  );
}
