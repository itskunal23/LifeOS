"use client";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { BookOpen, Briefcase, FastForward, Map as MapIcon, Moon, Sun, Users } from "lucide-react";
import { useAct } from "@/components/game/game-context";
import { useResultStore } from "@/components/game/result-store";
import { isTab, sheetHref, type SheetKey } from "@/lib/sheets";
import { cn } from "@/lib/utils";
import { SheetLink } from "./sheet";

interface DockProps {
  saveId: string;
  hour: number;
  timeLabel: string;
  tomorrow: string;
  unread: number;
  disabled: boolean;
}

const TABS = [
  { sheet: null, label: "Today", icon: Sun },
  { sheet: "places", label: "Explore", icon: MapIcon },
  { sheet: "people", label: "People", icon: Users },
  { sheet: "work", label: "Career", icon: Briefcase },
  { sheet: "life", label: "My Life", icon: BookOpen },
] as const satisfies readonly { sheet: SheetKey | null; label: string; icon: unknown }[];

/** Always on screen: the five tabs and, on Today, the clock and the button that moves time on. */
export function Dock({ saveId, hour, timeLabel, tomorrow, unread, disabled }: DockProps) {
  const param = useSearchParams().get("sheet");
  const opening = useResultStore((s) => s.opening);
  // Light up the tapped tab at once; the content follows.
  const current = opening ? (opening.key === "today" ? null : opening.key) : isTab(param) ? param : null;
  const onToday = !isTab(param);

  return (
    <nav aria-label="Game" className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[460px] border-t border-line bg-bg/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 md:border-x">
      {onToday && (
        <div className="flex items-center gap-2 border-b border-line px-4 py-2">
          <p className="min-w-0 flex-1 truncate text-[14px] text-muted">
            <span className="font-semibold tabular-nums text-ink">{timeLabel}</span>
            {hour >= 21 ? " · Getting late" : hour < 12 ? " · Morning" : hour < 17 ? " · Afternoon" : " · Evening"}
          </p>
          <SheetLink sheet="time" href={sheetHref(saveId, "time")} scroll={false} className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-accent active:bg-accent-soft" aria-label="Skip ahead a week or to the next milestone">
            <FastForward aria-hidden className="size-4" />
            Skip
          </SheetLink>
          <NextDay hour={hour} tomorrow={tomorrow} disabled={disabled} />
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
              className={cn("relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors active:opacity-60", active ? "text-accent" : "text-muted hover:text-ink")}
            >
              {active && <motion.span layoutId="tab-dot" aria-hidden className="absolute top-0 h-[3px] w-8 rounded-b-full bg-accent" transition={{ type: "spring", duration: 0.3, bounce: 0.1 }} />}
              <Icon aria-hidden className="size-[23px]" strokeWidth={active ? 2.2 : 1.8} />
              {label}
              {sheet === "people" && unread > 0 && (
                <span className="absolute left-1/2 top-1 ml-1.5 min-w-[18px] rounded-full bg-negative px-1 text-center text-[11px] font-semibold leading-[18px] text-white" aria-label={`${unread} unread`}>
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

function NextDay({ hour, tomorrow, disabled }: { hour: number; tomorrow: string; disabled: boolean }) {
  const { run, pending } = useAct();
  return (
    <button
      type="button"
      onClick={() => run({ type: "end_day" })}
      disabled={disabled || pending}
      aria-busy={pending}
      title={hour < 18 ? "Ends today early" : `Sleep until ${tomorrow}`}
      className="btn-steel flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] disabled:opacity-60"
    >
      <Moon aria-hidden className={cn("size-4", pending && "animate-pulse")} strokeWidth={2.5} />
      {pending ? "Sleeping…" : "Next day"}
    </button>
  );
}
