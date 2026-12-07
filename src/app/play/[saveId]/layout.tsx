import Link from "next/link";
import { CalendarDays, Clock3, CloudUpload, Settings, Smile, Zap } from "lucide-react";
import { Dock } from "@/components/game/dashboard/dock";
import { TabLoading } from "@/components/game/dashboard/sheet";
import { Avatar } from "@/components/game/dashboard/avatar";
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
  const mood = (h.wellbeing + (100 - h.stress)) / 2;
  const npcNames = Object.fromEntries(state.npcs.map((n) => [n.id, n.firstName]));

  return (
    <GameProvider saveId={saveId}>
      <div className="min-h-dvh bg-sunken">
        <div className="mx-auto flex min-h-dvh max-w-[460px] flex-col bg-bg md:border-x-2 md:border-outline">
          {/* Stays put while you scroll: who you are, how you feel, what you have. */}
          <header className="sticky top-0 z-20 border-b-2 border-outline bg-bg px-4 pb-2.5 pt-[max(0.6rem,env(safe-area-inset-top))]">
            <div className="flex items-center gap-3">
              <Avatar name={h.name} mood={mood} age={h.age} className="size-12" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-hand text-[19px] font-bold leading-tight">
                  <span className="sr-only">{greeting(h.hour)}, </span>
                  {h.firstName}
                </p>
                <p className="mt-0.5 flex items-center gap-2.5 truncate text-[12.5px] font-semibold text-muted">
                  <span className="sr-only">{h.name}, age {h.age}. </span>
                  <span className="flex items-center gap-1"><CalendarDays aria-hidden className="size-3.5" />{h.dateLabel}</span>
                  <span className="flex items-center gap-1 text-ink"><Clock3 aria-hidden className="size-3.5" />{h.timeLabel}</span>
                </p>
              </div>
              <p className={`flex items-center gap-1 rounded-full border-2 border-outline bg-money-soft py-0.5 pl-1 pr-2.5 text-[15px] font-extrabold tabular-nums ${h.cashCents < 0 ? "text-negative" : "text-ink"}`} aria-label={`Cash ${money(h.cashCents)}`}>
                <span aria-hidden className="flex size-[18px] items-center justify-center rounded-full border-2 border-outline bg-money text-[10px] font-black text-[#2b2140]">$</span>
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
            <div className="mt-2 grid grid-cols-2 gap-4">
              <StatBar label="Energy" value={h.energy} icon={Zap} />
              <StatBar label="Mood" value={mood} icon={Smile} />
            </div>
          </header>
          {/* Room for the tab bar, and on Today the time bar above it. */}
          <main className="relative flex-1 px-4 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-4">
            {children}
            <TabLoading />
          </main>
        </div>
      </div>
      <Dock saveId={saveId} hour={h.hour} energy={h.energy} tomorrow={weekdayName(state.save.day + 1)} unread={h.unreadCount} disabled={yearOver} />
      <ResultPanel npcNames={npcNames} />
      <Juice />
    </GameProvider>
  );
}
