"use client";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { BookOpen, Briefcase, FastForward, Moon, Sun, Users } from "lucide-react";
import { useAct } from "@/components/game/game-context";
import { useResultStore } from "@/components/game/result-store";
import { isTab, sheetHref, type SheetKey } from "@/lib/sheets";
import { cn } from "@/lib/utils";
import { SheetLink } from "./sheet";

interface DockProps {
  saveId: string;
  hour: number;
  energy: number;
  tomorrow: string;
  unread: number;
  disabled: boolean;
}

const TABS = [
  { sheet: null, label: "Today", icon: Sun },
  { sheet: "people", label: "People", icon: Users },
  { sheet: "work", label: "Career", icon: Briefcase },
  { sheet: "life", label: "My Life", icon: BookOpen },
] as const satisfies readonly { sheet: SheetKey | null; label: string; icon: unknown }[];

/** Always on screen: the tabs and, on Today, the buttons that move time on. Places come to you on Today, so there is no Explore tab. */
export function Dock({ saveId, hour, energy, tomorrow, unread, disabled }: DockProps) {
  const param = useSearchParams().get("sheet");
  const opening = useResultStore((s) => s.opening);
  // Light up the tapped tab at once; the content follows.
  const current = opening ? (opening.key === "today" ? null : opening.key) : isTab(param) ? param : null;
  const onToday = !isTab(param);

  return (
    <nav aria-label="Game" className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[460px] border-t-2 border-outline bg-bg pb-[env(safe-area-inset-bottom)] md:border-x-2">
      {onToday && (
        <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-line-strong px-4 py-2">
          <SheetLink sheet="time" href={sheetHref(saveId, "time")} scroll={false} className="-ml-3 flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[14.5px] font-bold text-accent active:bg-accent-soft" aria-label="Skip ahead a week or to the next milestone">
            <FastForward aria-hidden className="size-4" />
            Skip ahead
          </SheetLink>
          <NextDay hour={hour} spent={hour >= 18 || energy < 20} tomorrow={tomorrow} disabled={disabled} />
        </div>
      )}
      <div className="flex">
        {TABS.map(({ sheet, label, icon: Icon }) => {
          const active = current === sheet;
          return (
            <SheetLink
              key={label}
              sheet={sheet}
              href={sheet ? sheetHref(saveId, sheet) : `/play/${saveId}`}
              aria-current={active ? "page" : undefined}
              className={cn("relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11.5px] font-bold transition-colors active:scale-95", active ? "text-ink" : "text-muted hover:text-ink")}
            >
              <span className="relative flex h-8 w-14 items-center justify-center">
                {active && <motion.span layoutId="tab-dot" aria-hidden className="absolute inset-0 rounded-full border-2 border-outline bg-accent-soft" transition={{ type: "spring", duration: 0.35, bounce: 0.25 }} />}
                <Icon aria-hidden className={cn("relative size-[22px]", active && "text-accent")} strokeWidth={active ? 2.5 : 2} />
              </span>
              {label}
              {sheet === "people" && unread > 0 && (
                <span className="absolute left-1/2 top-0.5 ml-2 min-w-[20px] rounded-full border-2 border-outline bg-negative px-1 text-center text-[11px] font-semibold leading-[18px] text-white" aria-label={`${unread} unread`}>
                  {unread}
                </span>
              )}
            </SheetLink>
          );
        })}
      </div>
    </nav>
  );
}

function NextDay({ hour, spent, tomorrow, disabled }: { hour: number; spent: boolean; tomorrow: string; disabled: boolean }) {
  const { run, pending } = useAct();
  return (
    <button
      type="button"
      onClick={() => run({ type: "end_day" })}
      disabled={disabled || pending}
      aria-busy={pending}
      title={hour < 18 ? "Ends today early" : `Sleep until ${tomorrow}`}
      // Early in the day it's a quiet option, so a new player isn't nudged into skipping their day;
      // by evening, or once you're exhausted, it's the obvious next step.
      className={cn(
        "flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] disabled:opacity-60",
        spent ? "btn-steel" : "btn-paper",
      )}
    >
      <Moon aria-hidden className={cn("size-4", pending && "animate-pulse")} strokeWidth={2.5} />
      {pending ? "Sleeping…" : "Next day"}
    </button>
  );
}
