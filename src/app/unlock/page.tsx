import Link from "next/link";
import { Check } from "lucide-react";
import { Logo } from "@/components/logo";
import { FREE_TIER_SUMMARY, FULL_GAME } from "@/content/products";
import { track } from "@/lib/analytics";
import { devUnlockEnabled, fullGamePriceLabel, getAccess } from "@/server/entitlements";
import { requireUser } from "@/server/game-service";
import { UnlockForm } from "./unlock-form";

export const metadata = { title: "The full game" };

const SAVE_PATH = /^\/play\/[0-9a-f-]{36}$/i;

export default async function UnlockPage({ searchParams }: { searchParams: Promise<{ from?: string; saved?: string }> }) {
  const [{ user }, { from, saved }] = await Promise.all([requireUser(), searchParams]);
  const access = await getAccess(user.id);
  const returnTo = typeof from === "string" && SAVE_PATH.test(from) ? from : null;
  const guest = !!user.is_anonymous;
  track(user.id, "unlock_viewed", { guest, owned: access.fullGame });

  return (
    <div className="mx-auto max-w-[680px] px-6 py-10">
      <header className="flex items-center justify-between">
        <Logo href="/play" />
        <Link href={returnTo ?? "/play"} className="text-[13.5px] text-muted hover:text-ink">
          {returnTo ? "Back to your life" : "Your lives"}
        </Link>
      </header>

      <p className="eyebrow mt-16">One-time unlock</p>
      <h1 className="mt-2 font-display text-[36px] font-semibold leading-tight tracking-tight">{FULL_GAME.name}</h1>
      <p className="mt-2 max-w-prose text-[16px] text-ink-soft">{FULL_GAME.tagline}</p>

      <ul className="mt-8 space-y-3">
        {FULL_GAME.includes.map((item) => (
          <li key={item} className="flex gap-3 text-[15px]">
            <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-positive" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-6 text-[13.5px] text-muted">
        Pay once, keep it. No subscription, no timers, nothing to buy to skip ahead. {FREE_TIER_SUMMARY}
      </p>

      <section className="mt-10 rounded-xl border border-line bg-surface p-6">
        {access.fullGame ? (
          <div>
            <p className="text-[15px] font-medium text-positive">The full game is unlocked on this account.</p>
            <Link href={returnTo ?? "/play"} className="btn-steel mt-4 inline-block rounded-lg px-5 py-2.5 text-[14.5px]">
              {returnTo ? "Keep living" : "Your lives"}
            </Link>
          </div>
        ) : (
          <div>
            {saved && !guest && <p role="status" className="mb-4 text-[14px] text-positive">Your progress is saved to {user.email}.</p>}
            <UnlockForm returnTo={returnTo} available={devUnlockEnabled()} priceLabel={fullGamePriceLabel()} />
            {/* Email stays optional, even here. Without one, a guest's lives and unlock stay in this browser. */}
            {guest && (
              <p className="mt-5 text-[13.5px] leading-snug text-muted">
                You&apos;re playing as a guest, so your lives and this unlock are kept in this browser only. If you want them on other devices or safe from a cleared browser,{" "}
                <Link href="/save" className="font-bold text-accent">
                  add an email (optional)
                </Link>
                .
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
