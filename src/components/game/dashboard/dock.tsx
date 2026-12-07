"use client";
import { useSearchParams } from "next/navigation";
import { BookOpen, GraduationCap, MapPin, Moon, Users } from "lucide-react";
import { useAct } from "@/components/game/game-context";
import { sheetHref, type SheetKey } from "@/lib/sheets";
import { cn } from "@/lib/utils";
import { SheetLink, SheetShell } from "./sheet";

interface DockProps {
  saveId: string;
  energy: number;
  wellbeing: number;
  stress: number;
  hour: number;
  tomorrow: string;
  unread: number;
  disabled: boolean;
}

const LEFT = [
  { sheet: "work", label: "Career", icon: GraduationCap },
  { sheet: "people", label: "People", icon: Users },
] as const;
const RIGHT = [
  { sheet: "places", label: "Places", icon: MapPin },
  { sheet: "life", label: "My life", icon: BookOpen },
] as const;

/** Always on screen: how you're doing, the four menus, and the button that moves time on. */
export function Dock({ saveId, energy, wellbeing, stress, hour, tomorrow, unread, disabled }: DockProps) {
  const open = useSearchParams().get("sheet");
  const item = ({ sheet, label, icon: Icon }: { sheet: SheetKey; label: string; icon: typeof Users }) => (
    <SheetLink
      key={sheet}
      sheet={sheet}
      href={sheetHref(saveId, sheet)}
      aria-current={open === sheet ? "page" : undefined}
      className={cn("relative flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] font-medium transition-colors active:opacity-60", open === sheet ? "text-accent" : "text-muted hover:text-ink")}
    >
      <Icon aria-hidden className="size-[25px]" strokeWidth={1.8} />
      {label}
      {sheet === "people" && unread > 0 && (
        <span className="absolute right-[24%] top-0 min-w-[18px] rounded-full bg-negative px-1 text-center text-[11px] font-semibold leading-[18px] text-white" aria-label={`${unread} unread`}>
          {unread}
        </span>
      )}
    </SheetLink>
  );

  return (
    <>
      <nav aria-label="Game" className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[460px] border-t border-line bg-white/85 px-2 pb-[calc(0.25rem+env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-xl backdrop-saturate-150 md:border-x">
        <div className="grid grid-cols-3 gap-3 px-3">
          <Stat label="Energy" value={energy} />
          <Stat label="Wellbeing" value={wellbeing} />
          <Stat label="Stress" value={stress} invert />
        </div>
        <div className="mt-2 flex items-end">
          {LEFT.map(item)}
          <NextDay hour={hour} tomorrow={tomorrow} disabled={disabled} />
          {RIGHT.map(item)}
        </div>
      </nav>
      <SheetShell />
    </>
  );
}

/** A stat as a coloured bar: blue when fine, orange when slipping, red when it needs you. */
function Stat({ label, value, invert }: { label: string; value: number; invert?: boolean }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const bad = invert ? v >= 70 : v < 25;
  const warn = invert ? v >= 50 : v < 45;
  const tone = bad ? "bg-negative" : warn ? "bg-caution" : "bg-accent";
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between text-[11.5px]">
        <span className="font-medium text-muted">{label}</span>
        <span className={cn("font-semibold tabular-nums", bad ? "text-negative" : warn ? "text-caution" : "text-ink")}>{v}%</span>
      </div>
      <div className="mt-1 h-[7px] overflow-hidden rounded-full bg-sunken" role="meter" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out", tone)} style={{ width: `${v}%` }} />
      </div>
    </div>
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
      className="btn-steel mx-1 -mt-3 mb-1 flex h-[58px] w-[124px] shrink-0 flex-col items-center justify-center rounded-full leading-tight disabled:opacity-60"
    >
      <span className="flex items-center gap-1.5 text-[17px] font-bold">
        <Moon aria-hidden className={cn("size-[17px]", pending && "animate-pulse")} strokeWidth={2.5} />
        {pending ? "Sleeping…" : "Next day"}
      </span>
      <span className="text-[11px] font-medium opacity-85">{hour < 18 ? "Ends today early" : tomorrow}</span>
    </button>
  );
}
