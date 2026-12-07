"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { money } from "./preview";
import { useResultStore } from "./result-store";

const CHIP = {
  positive: "bg-positive-soft text-positive",
  negative: "bg-negative-soft text-negative",
  neutral: "bg-sunken text-ink-soft",
} as const;

/**
 * What just happened, front and centre: a card pops up over the screen with the outcome and
 * what it changed, and OK takes you back. Tapping outside or Escape also closes it.
 * An overlay (sheet, event pop-up) renders its own copy so it sits above that overlay's backdrop.
 */
export function ResultPanel({ npcNames, inSheet }: { npcNames: Record<string, string>; inSheet?: boolean }) {
  const { response, seq, clear, overlays } = useResultStore();
  const reduce = useReducedMotion();
  const ok = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!response) return;
    ok.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && clear();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [response, seq, clear]);

  if (overlays > 0 && !inSheet) return null;

  return (
    <AnimatePresence>
      {response && (
        <motion.div
          key={seq}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={(e) => e.target === e.currentTarget && clear()}
        >
          <motion.div
            role="status"
            aria-live="polite"
            initial={reduce ? false : { scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 520, damping: 30 }}
            className="w-full max-w-[340px] overflow-hidden rounded-[18px] bg-raised text-center shadow-raised"
          >
            <div className="max-h-[62dvh] overflow-y-auto px-5 pb-4 pt-5">
              {response.ok ? (
                <>
                  <p className="text-[18px] font-semibold leading-snug text-ink">{response.result.headline}</p>
                  {response.result.daysPassed > 1 && (
                    <p className="mt-0.5 text-[13px] text-muted">
                      {response.result.daysPassed} days passed
                    </p>
                  )}
                  {response.result.narrative.length > 0 && (
                    <div className="mt-2 space-y-1.5 text-[14.5px] leading-snug text-ink-soft">
                      {response.result.narrative.slice(0, 4).map((n, i) => (
                        <p key={i}>{n}</p>
                      ))}
                    </div>
                  )}
                  {response.result.line && (
                    <p className="mt-3 rounded-xl bg-surface px-3 py-2 text-[14.5px] italic text-ink-soft">
                      “{response.result.line.text}”
                      {npcNames[response.result.line.npcId] && <span className="mt-0.5 block text-[12.5px] not-italic text-muted">{npcNames[response.result.line.npcId]}</span>}
                    </p>
                  )}
                  {response.result.changes.length > 0 && (
                    <ul className="mt-4 flex flex-wrap justify-center gap-1.5">
                      {response.result.changes.slice(0, 10).map((c, i) => (
                        <li key={i} className={cn("rounded-full px-2.5 py-1 text-[12.5px] font-semibold", CHIP[c.tone])}>
                          {c.label}
                          {c.delta !== undefined && c.delta !== 0 && <span> {c.kind === "money" ? money(c.delta, { sign: true }) : signed(c.delta)}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <>
                  <p className="text-[17px] font-semibold text-ink">Not right now</p>
                  <ul className="mt-1.5 space-y-1 text-[14.5px] text-ink-soft">
                    {response.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <button
              ref={ok}
              type="button"
              onClick={clear}
              className="w-full border-t border-line py-3.5 text-[17px] font-semibold text-accent hover:bg-surface active:bg-sunken focus-visible:outline-offset-[-2px]"
            >
              OK
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function signed(n: number) {
  const r = Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  return r > 0 ? `+${r}` : `−${Math.abs(r)}`;
}
