import Link from "next/link";
import { Clock, Layers, MapPin, Settings } from "lucide-react";
import { Dock } from "@/components/game/dashboard/dock";
import { GameProvider } from "@/components/game/game-context";
import { money } from "@/components/game/preview";
import { ResultPanel } from "@/components/game/result-panel";
import { GuestBanner } from "@/components/guest-banner";
import { headerView } from "@/features/views";
import { freeYearOver } from "@/game-engine/access";
import { weekdayName } from "@/game-engine/time";
import { getAccess } from "@/server/entitlements";
import { getGame, requireUser } from "@/server/game-service";

/** The game is one phone-width column on every screen: you, your feed, and the dock. */
export default async function GameLayout({ children, params }: { children: React.ReactNode; params: Promise<{ saveId: string }> }) {
  const { saveId } = await params;
  const [state, { user }] = await Promise.all([getGame(saveId), requireUser()]);
  const guest = !!user.is_anonymous;
  const yearOver = freeYearOver(state, await getAccess(user.id));
  const h = headerView(state);
  const initials = `${state.character.firstName[0] ?? ""}${state.character.lastName[0] ?? ""}`;
  const npcNames = Object.fromEntries(state.npcs.map((n) => [n.id, n.firstName]));

  return (
    <GameProvider saveId={saveId}>
      <div className="min-h-dvh bg-surface">
        <div className="mx-auto flex min-h-dvh max-w-[460px] flex-col bg-bg md:border-x md:border-line">
          {guest && <GuestBanner compact />}
          <header className="px-4 pt-4">
            <div className="flex items-center gap-3">
              <span aria-hidden className="inline-flex size-[52px] shrink-0 items-center justify-center rounded-full bg-accent text-[19px] font-semibold text-white">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[21px] font-bold leading-tight tracking-tight">{h.name}</p>
                <p className="truncate text-[13.5px] text-muted">
                  Age {h.age}, {h.status}
                </p>
              </div>
              <nav aria-label="Account" className="-mr-1.5 flex shrink-0">
                <Link href="/play" className="rounded-full p-2 text-accent hover:bg-accent-soft" aria-label="Your lives">
                  <Layers aria-hidden className="size-[20px]" />
                </Link>
                <Link href="/settings" className="rounded-full p-2 text-accent hover:bg-accent-soft" aria-label="Settings">
                  <Settings aria-hidden className="size-[20px]" />
                </Link>
              </nav>
            </div>
            <dl className="mt-3 flex items-center gap-x-4 border-b border-line pb-3 text-[13.5px]">
              <div className="flex items-center gap-1.5 text-ink-soft">
                <dt>
                  <Clock aria-label="Time" className="size-[15px] text-muted" />
                </dt>
                <dd className="tabular-nums">{h.timeLabel}</dd>
              </div>
              <div className="flex min-w-0 items-center gap-1.5 text-ink-soft">
                <dt>
                  <MapPin aria-label="Location" className="size-[15px] text-muted" />
                </dt>
                <dd className="truncate">{h.location.name}</dd>
              </div>
              <div className="ml-auto flex items-baseline gap-1.5">
                <dt className="text-[12.5px] text-muted">Cash</dt>
                <dd className={`text-[16px] font-bold tabular-nums ${h.cashCents < 0 ? "text-negative" : "text-positive"}`}>{money(h.cashCents)}</dd>
              </div>
            </dl>
          </header>
          <main className="flex-1 px-4 pb-[calc(11rem+env(safe-area-inset-bottom))]">{children}</main>
        </div>
      </div>
      <Dock
        saveId={saveId}
        energy={h.energy}
        wellbeing={h.wellbeing}
        stress={h.stress}
        hour={h.hour}
        tomorrow={weekdayName(state.save.day + 1)}
        unread={h.unreadCount}
        disabled={yearOver}
      />
      <ResultPanel npcNames={npcNames} />
    </GameProvider>
  );
}
