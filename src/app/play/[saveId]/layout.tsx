import Link from "next/link";
import { CloudUpload, Settings } from "lucide-react";
import { Dock } from "@/components/game/dashboard/dock";
import { TabLoading } from "@/components/game/dashboard/sheet";
import { StatBar } from "@/components/game/dashboard/stat-bar";
import { GameProvider } from "@/components/game/game-context";
import { money } from "@/components/game/preview";
import { ResultPanel } from "@/components/game/result-panel";
import { CashCounter, Juice } from "@/components/game/juice";
import { greeting, headerView } from "@/features/views";
import { freeTierOver } from "@/game-engine/access";
import { weekdayName } from "@/game-engine/time";
import { getAccess } from "@/server/entitlements";
import { getGame, requireUser } from "@/server/game-service";

/** One phone-width column on every screen: who and where you are, the content, and the tab bar. */
export default async function GameLayout({ children, params }: { children: React.ReactNode; params: Promise<{ saveId: string }> }) {
  const { saveId } = await params;
  const [state, { user }] = await Promise.all([getGame(saveId), requireUser()]);
  const guest = !!user.is_anonymous;
  const yearOver = freeTierOver(state, await getAccess(user.id));
  const h = headerView(state);
  const initials = `${state.character.firstName[0] ?? ""}${state.character.lastName[0] ?? ""}`;
  const npcNames = Object.fromEntries(state.npcs.map((n) => [n.id, n.firstName]));

  return (
    <GameProvider saveId={saveId}>
      <div className="min-h-dvh bg-surface">
        <div className="mx-auto flex min-h-dvh max-w-[460px] flex-col bg-bg md:border-x md:border-line">
          <header className="px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div className="flex items-center gap-3">
              <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-[15px] font-semibold text-white">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[17px] font-bold leading-tight tracking-tight">
                  {greeting(h.hour)}, {h.firstName}
                </p>
                <p className="truncate text-[13px] text-muted">
                  <span className="sr-only">{h.name}, </span>
                  {h.age} · {h.dateLabel} · {h.location.name}
                </p>
              </div>
              <p className={`text-[16px] font-bold tabular-nums ${h.cashCents < 0 ? "text-negative" : "text-positive"}`} aria-label={`Cash ${money(h.cashCents)}`}>
                <CashCounter cents={h.cashCents} />
              </p>
              <nav aria-label="Account" className="-mr-2 flex shrink-0">
                {guest && (
                  <Link href="/save" className="flex size-11 items-center justify-center rounded-full text-accent hover:bg-accent-soft" aria-label="Playing as a guest: save your progress">
                    <CloudUpload aria-hidden className="size-[20px]" />
                  </Link>
                )}
                <Link href="/settings" className="flex size-11 items-center justify-center rounded-full text-muted hover:bg-sunken" aria-label="Settings">
                  <Settings aria-hidden className="size-[20px]" />
                </Link>
              </nav>
            </div>
            {/* Two bars, not three: wellbeing and stress move together, so the player reads them as one mood. */}
            <div className="mt-2 grid grid-cols-2 gap-4 border-b border-line pb-2.5">
              <StatBar label="Energy" value={h.energy} />
              <StatBar label="Mood" value={(h.wellbeing + (100 - h.stress)) / 2} />
            </div>
          </header>
          {/* Room for the tab bar, and on Today the time bar above it. */}
          <main className="relative flex-1 px-4 pb-[calc(8.5rem+env(safe-area-inset-bottom))] pt-3">
            {children}
            <TabLoading />
          </main>
        </div>
      </div>
      <Dock saveId={saveId} hour={h.hour} timeLabel={h.timeLabel} tomorrow={weekdayName(state.save.day + 1)} unread={h.unreadCount} disabled={yearOver} />
      <ResultPanel npcNames={npcNames} />
      <Juice />
    </GameProvider>
  );
}
