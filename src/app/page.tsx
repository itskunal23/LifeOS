import Link from "next/link";
import { Logo } from "@/components/logo";
import { Meter } from "@/components/ui/meter";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { startAsGuest } from "@/app/actions";

const STEPS = [
  { title: "Make your character", body: "Enter a name, then pick where you grew up and what you're into. No email needed. It takes about two minutes." },
  { title: "Move into your dorm", body: "You arrive at Wexler Hall the week before term starts. Your roommate, Theo, has already taken the bed by the window." },
  { title: "Choose what to do next", body: "The Today screen lists what you can do right now and what each choice costs in time, energy and money. When you're done, end the day." },
];

const FEATURES = [
  { title: "People remember you", body: "Thirteen residents of Larkhaven have their own jobs, plans and bad weeks. They remember how you treated them." },
  { title: "Every hour counts", body: "Lectures, shifts, late nights and coffee with friends all take time. You can't fit in everything." },
  { title: "Careers that play differently", body: "Software, consulting, service work or research. Each one has its own reviews and its own ways to go wrong." },
  { title: "Your life story", body: "Everything that happens is written into a timeline, year by year, so you can look back at how you got here." },
];

/** Signed-out visitors start as a guest; anyone signed in goes back to their lives. */
function StartButton({ signedIn, className, children }: { signedIn: boolean; className: string; children: React.ReactNode }) {
  if (signedIn) {
    return (
      <Link href="/play" className={`btn-steel ${className}`}>
        {children}
      </Link>
    );
  }
  return (
    <form action={startAsGuest} className="inline-block">
      <button type="submit" className={`btn-steel ${className}`}>
        {children}
      </button>
    </form>
  );
}

const ERRORS: Record<string, string> = {
  busy: "Too many new games from this connection. Wait a minute and try again.",
  guest: "We couldn't start a game just now. Please try again.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  let signedIn = false;
  if (isSupabaseConfigured()) {
    const { data } = await (await createClient()).auth.getUser();
    signedIn = !!data.user;
  }

  return (
    <div className="mx-auto max-w-[1120px] px-6">
      <header className="flex items-center justify-between py-6">
        <Logo />
        <nav className="flex items-center gap-5 text-[14px]">
          {!signedIn && (
            <Link href="/signin" className="text-muted hover:text-ink">
              Sign in
            </Link>
          )}
          <StartButton signedIn={signedIn} className="rounded-lg px-4 py-2">
            {signedIn ? "Continue" : "Start playing"}
          </StartButton>
        </nav>
      </header>

      <main>
        <section className="grid items-center gap-12 pb-20 pt-10 md:grid-cols-[1.1fr_1fr] md:pt-20">
          <div>
            <h1 className="font-display text-[44px] font-semibold leading-[1.05] tracking-[-0.02em] md:text-[64px]">
              You&apos;re eighteen. What happens next is up to you.
            </h1>
            <p className="mt-6 max-w-[34rem] text-[17px] leading-relaxed text-ink-soft">
              LifeOS is a life simulator. Pick from three universities, move into a dorm and decide how every day goes: classes, friends, money and work. The people you meet remember your choices.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <StartButton signedIn={signedIn} className="rounded-xl px-7 py-3.5 text-[16px]">
                {signedIn ? "Back to your life" : "Start a new life"}
              </StartButton>
              <span className="text-[13.5px] text-muted">No sign-up needed. Add an email later to save your progress.</span>
            </div>
            {error && ERRORS[error] && (
              <p role="alert" className="mt-4 text-[14px] text-negative">
                {ERRORS[error]}
              </p>
            )}
          </div>

          <figure aria-label="An example of a life in progress" className="mx-auto w-full max-w-[380px]">
            <div className="steel-rim rounded-2xl p-5 shadow-raised">
              <div className="flex items-center gap-3">
                <span aria-hidden className="inline-flex size-12 items-center justify-center rounded-full bg-accent-soft font-display text-[17px] font-semibold text-accent">
                  AM
                </span>
                <div>
                  <p className="font-display text-[17px] font-semibold">Ava Mendes, 18</p>
                  <p className="text-[13px] text-muted">First year, Calder State University</p>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-3">
                <Meter label="Energy" value={64} />
                <Meter label="Wellbeing" value={71} />
                <Meter label="Stress" value={38} invert />
                <div className="flex items-baseline justify-between text-[11.5px]">
                  <span className="text-muted">Cash</span>
                  <span className="font-display text-[14px] font-semibold">$1,240</span>
                </div>
              </div>
              <div className="mt-5 rounded-xl bg-sunken p-4">
                <p className="text-[12.5px] text-muted">Thursday, 11pm</p>
                <p className="mt-1 font-display text-[17px] font-semibold leading-snug">Theo knocks on your door.</p>
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink-soft">He&apos;s failing Calculus and hasn&apos;t told anyone. He asks if you&apos;d look at his problem set.</p>
                <div className="mt-3 grid gap-2 text-[14px]">
                  <span className="rounded-lg border border-line-strong px-3 py-2">Stay up and work through it together</span>
                  <span className="rounded-lg border border-line px-3 py-2 text-muted">Point him to office hours</span>
                </div>
              </div>
            </div>
            <figcaption className="mt-3 text-center text-[12.5px] text-faint">An example decision from the first week.</figcaption>
          </figure>
        </section>

        <section aria-labelledby="how" className="border-t border-line py-16">
          <h2 id="how" className="font-display text-[28px] font-semibold tracking-tight">
            How to start
          </h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span aria-hidden className="btn-steel inline-flex size-9 shrink-0 items-center justify-center rounded-full text-[15px]">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-display text-[17px] font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-10">
            <StartButton signedIn={signedIn} className="inline-block rounded-xl px-6 py-3 text-[15px]">
              {signedIn ? "Back to your life" : "Make your character"}
            </StartButton>
          </div>
        </section>

        <section aria-labelledby="inside" className="border-t border-line py-16">
          <h2 id="inside" className="font-display text-[28px] font-semibold tracking-tight">
            What&apos;s in a life
          </h2>
          <div className="mt-8 grid gap-x-12 gap-y-8 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="border-l-2 border-accent/40 pl-4">
                <h3 className="font-display text-[17px] font-semibold">{f.title}</h3>
                <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-muted">{f.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8 text-[12.5px] text-faint">
        LifeOS is fiction. Every person, company, university and place in it is made up.
      </footer>
    </div>
  );
}
