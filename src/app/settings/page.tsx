import Link from "next/link";
import { requireUser, saveSlots } from "@/server/game-service";
import { GuestBanner } from "@/components/guest-banner";
import { DeleteAccountForm } from "./delete-account-form";
import { SetPasswordForm } from "./set-password-form";

export const metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const [{ user }, { saved }, slots] = await Promise.all([requireUser(), searchParams, saveSlots()]);
  const needsPassword = !user.is_anonymous && !!user.email && user.user_metadata?.password_set === false;
  return (
    <div className="mx-auto max-w-[620px] px-6 py-10">
      <Link href="/play" className="text-[13.5px] text-muted hover:text-ink">
        Back to your lives
      </Link>
      <h1 className="mt-8 font-serif text-[36px]">Settings</h1>
      <section className="mt-8 border-t border-line pt-6">
        <h2 className="eyebrow">Account</h2>
        {user.is_anonymous ? (
          <div className="mt-3 max-w-sm">
            <GuestBanner />
          </div>
        ) : (
          <p className="mt-2 text-[14.5px]">
            Signed in as <span className="font-medium">{user.email}</span>
          </p>
        )}
        {saved && <p role="status" className="mt-2 text-[14px] text-positive">Password set. Your progress is saved.</p>}
        {needsPassword && (
          <>
            <p className="mt-3 text-[14px] text-muted">Your email is confirmed. Set a password so you can sign in on other devices.</p>
            <SetPasswordForm />
          </>
        )}
      </section>
      <section className="mt-8 border-t border-line pt-6">
        <h2 className="eyebrow">Game</h2>
        {slots.fullGame ? (
          <p className="mt-2 text-[14.5px]">Full game unlocked. Up to {slots.max} lives at once.</p>
        ) : (
          <p className="mt-2 text-[14.5px] text-ink-soft">
            Free first term, up to {slots.max} lives.{" "}
            <Link href="/unlock" className="text-accent hover:underline">
              See the full game
            </Link>
          </p>
        )}
      </section>
      <section className="mt-8 border-t border-line pt-6">
        <h2 className="eyebrow">Theme</h2>
        <p className="mt-2 text-[14px] text-muted">LifeOS uses a dark theme.</p>
      </section>
      <section className="mt-8 border-t border-line pt-6">
        <h2 className="eyebrow text-negative">Delete account</h2>
        <p className="mt-2 text-[14px] text-muted">Permanently deletes your account and every life saved to it. This can&apos;t be undone.</p>
        <DeleteAccountForm />
      </section>
    </div>
  );
}
