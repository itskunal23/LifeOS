import Link from "next/link";
import { Plus } from "lucide-react";
import { Logo } from "@/components/logo";
import { DeleteSaveButton } from "@/components/delete-save-button";
import { formatDate } from "@/game-engine/time";
import { listSaves, requireUser, saveSlots } from "@/server/game-service";
import { SAVE_SLOTS } from "@/content/products";
import { GuestBanner } from "@/components/guest-banner";
import { signOut } from "@/app/actions";

export const metadata = { title: "Your lives" };

export default async function PlayPage({ searchParams }: { searchParams: Promise<{ saved?: string; unlocked?: string }> }) {
  const [saves, { user }, { saved, unlocked }, slots] = await Promise.all([listSaves(), requireUser(), searchParams, saveSlots()]);
  const guest = !!user.is_anonymous;
  return (
    <div className="mx-auto max-w-[760px] px-6 py-10">
      <header className="flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-4 text-[13.5px]">
          <Link href="/settings" className="text-muted hover:text-ink">
            Settings
          </Link>
          {!guest && (
            <form action={signOut}>
              <button type="submit" className="text-muted hover:text-ink">
                Sign out
              </button>
            </form>
          )}
        </div>
      </header>

      <h1 className="mt-16 font-serif text-[40px] leading-tight">Your lives</h1>
      <p className="mt-1 text-[14.5px] text-muted">
        You can keep up to {slots.max} at a time. Each one is saved after every action.
        {!slots.fullGame && (
          <>
            {" "}
            <Link href="/unlock" className="text-accent hover:underline">
              The full game
            </Link>{" "}
            keeps {SAVE_SLOTS.full}.
          </>
        )}
      </p>
      {unlocked && slots.fullGame && (
        <p role="status" className="mt-4 rounded-lg border border-positive/40 bg-positive-soft px-3 py-2 text-[14px] text-positive">
          The full game is unlocked. Every life can carry on past the first term.
        </p>
      )}
      {saved && !guest && (
        <p role="status" className="mt-4 rounded-lg border border-positive/40 bg-positive-soft px-3 py-2 text-[14px] text-positive">
          Your progress is saved to {user.email}.
        </p>
      )}
      {guest && (
        <div className="mt-6 max-w-sm">
          <GuestBanner />
        </div>
      )}

      <ul className="mt-8 divide-y divide-line border-y border-line">
        {saves.map((s) => (
          <li key={s.id} className="flex items-center gap-4 py-5">
            <Link href={`/play/${s.id}`} className="group min-w-0 flex-1">
              <p className="font-serif text-[24px] leading-tight group-hover:text-accent">
                {s.firstName} {s.lastName}
              </p>
              <p className="mt-0.5 font-mono text-[12px] text-muted">
                {formatDate(s.day, { year: true })}, year {Math.floor(s.day / 364) + 1}, last played {new Date(s.lastPlayedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </p>
            </Link>
            <DeleteSaveButton saveId={s.id} name={s.firstName} />
          </li>
        ))}
        {saves.length === 0 && <li className="py-8 text-[15px] text-muted">No lives yet. Your first one begins the week before term starts.</li>}
      </ul>

      {saves.length < slots.max && (
        <Link href="/play/new" className="mt-6 inline-flex items-center gap-2 btn-steel rounded-lg px-5 py-3 text-[15px] ">
          <Plus aria-hidden className="size-4" /> Start a new life
        </Link>
      )}
    </div>
  );
}
