import Link from "next/link";
import { MapPin, Settings, Layers } from "lucide-react";
import { GameNav } from "@/components/game/game-nav";
import { GameProvider } from "@/components/game/game-context";
import { money } from "@/components/game/preview";
import { ResultPanel } from "@/components/game/result-panel";
import { Meter } from "@/components/ui/meter";
import { Logo } from "@/components/logo";
import { headerView } from "@/features/views";
import { getGame, requireUser } from "@/server/game-service";
import { GuestBanner } from "@/components/guest-banner";

export default async function GameLayout({ children, params }: { children: React.ReactNode; params: Promise<{ saveId: string }> }) {
  const { saveId } = await params;
  const [state, { user }] = await Promise.all([getGame(saveId), requireUser()]);
  const guest = !!user.is_anonymous;
  const h = headerView(state);
  const initials = `${state.character.firstName[0] ?? ""}${state.character.lastName[0] ?? ""}`;
  const npcNames = Object.fromEntries(state.npcs.map((n) => [n.id, n.firstName]));

  return (
    <GameProvider saveId={saveId}>
      <div className="mx-auto flex min-h-dvh max-w-[1240px]">
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line px-4 py-6 md:flex">
          <Logo href="/play" className="px-3" />
          <section aria-label="Your life" className="steel-rim mt-6 rounded-2xl p-4 shadow-raised">
            <div className="flex items-center gap-3">
              <span aria-hidden className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-[15px] font-semibold text-accent">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-[16px] font-semibold leading-tight">{h.name}</p>
                <p className="text-[12.5px] text-muted">Age {h.age}</p>
              </div>
            </div>
            <p className="mt-2 text-[12.5px] leading-snug text-ink-soft">{h.status}</p>
            <div className="mt-4 space-y-2.5">
              <Meter label="Energy" value={h.energy} />
              <Meter label="Wellbeing" value={h.wellbeing} />
              <Meter label="Stress" value={h.stress} invert />
            </div>
            <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3 text-[12px]">
              <span className="text-muted">Cash</span>
              <span className="font-display text-[15px] font-semibold text-ink">{money(h.cashCents)}</span>
            </div>
          </section>
          <div className="mt-4 space-y-1 px-3 text-[13px]">
            <p className="text-ink-soft">
              {h.dateLabel}, {h.timeLabel}
            </p>
            <p className="flex items-center gap-1.5 text-muted">
              <MapPin aria-hidden className="size-3.5 text-accent" />
              {h.location.name}
            </p>
          </div>
          <div className="mt-4">
            <GameNav saveId={saveId} mode="sidebar" badges={{ today: h.pendingCount, connect: h.unreadCount }} />
          </div>
          {guest && (
            <div className="mt-auto pt-4">
              <GuestBanner />
            </div>
          )}
          <div className={`${guest ? "mt-3" : "mt-auto"} space-y-0.5 border-t border-line pt-3 text-[13px]`}>
            <Link href="/play" className="flex items-center gap-3 rounded-md px-3 py-1.5 text-muted hover:text-ink">
              <Layers aria-hidden className="size-4" /> Your lives
            </Link>
            <Link href="/settings" className="flex items-center gap-3 rounded-md px-3 py-1.5 text-muted hover:text-ink">
              <Settings aria-hidden className="size-4" /> Settings
            </Link>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {guest && <GuestBanner compact />}
          <header className="sticky top-0 z-20 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur md:hidden">
            <div className="flex items-center gap-3">
              <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-[13px] font-semibold text-accent">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-[15px] font-semibold leading-tight">
                  {h.name}, {h.age}
                </p>
                <p className="truncate text-[11.5px] text-muted">
                  {h.timeLabel}, {h.location.name}
                </p>
              </div>
              <p className="shrink-0 font-display text-[15px] font-semibold">{money(h.cashCents)}</p>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-3">
              <Meter label="Energy" value={h.energy} />
              <Meter label="Wellbeing" value={h.wellbeing} />
              <Meter label="Stress" value={h.stress} invert />
            </div>
          </header>
          <main className="px-4 pb-44 pt-6 md:px-10 md:pb-16 md:pt-10">{children}</main>
          <div className="md:hidden">
            <GameNav saveId={saveId} mode="tabs" badges={{ today: h.pendingCount, connect: h.unreadCount }} />
          </div>
        </div>
      </div>
      <ResultPanel npcNames={npcNames} />
    </GameProvider>
  );
}
