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
 * What just happened. Routine outcomes slide in as a toast that clears itself; anything that
 * matters (a decision, a reply, a new day) pops up as a card, and OK takes you back. Tapping outside or Escape also closes it.
 * An overlay (sheet, event pop-up) renders its own copy so it sits above that overlay's backdrop.
 */
export function ResultPanel({ npcNames, inSheet }: { npcNames: Record<string, string>; inSheet?: boolean }) {
  const { response, minor, seq, clear, overlays } = useResultStore();
  const reduce = useReducedMotion();
  const ok = useRef<HTMLButtonElement>(null);

  // A toast clears itself; it never takes focus, so play carries straight on.
  useEffect(() => {
    if (!response || !minor) return;
    const t = window.setTimeout(clear, 2400);
    return () => window.clearTimeout(t);
  }, [response, minor, seq, clear]);

  useEffect(() => {
    if (!response || minor) return;
    ok.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && clear();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [response, minor, seq, clear]);

  if (overlays > 0 && !inSheet) return null;

  if (response?.ok && minor) {
    const r = response.result;
    const changes = r.changes.filter((c) => c.delta === undefined || c.delta !== 0).sort((a, b) => Number(celebratory(b.label) || b.label.startsWith("Combo")) - Number(celebratory(a.label) || a.label.startsWith("Combo"))).slice(0, 4);
    return (
      <AnimatePresence>
        <motion.button
          key={seq}
          type="button"
          role="status"
          aria-live="polite"
          onClick={clear}
          initial={reduce ? false : { y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 34 }}
          className="fixed inset-x-0 bottom-[calc(7.5rem+env(safe-area-inset-bottom))] z-50 mx-auto block w-[calc(100%-2rem)] max-w-[428px] rounded-2xl border-2 border-outline bg-raised px-4 py-3 text-left shadow-raised"
        >
          <p className="font-hand text-[16px] font-bold leading-snug text-ink">{r.headline || r.narrative[0]}</p>
          {r.headline && r.narrative[0] && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ink-soft">{r.narrative[0]}</p>}
          {changes.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {changes.map((c, i) => (
                <motion.li
                  key={i}
                  initial={reduce ? false : { scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 600, damping: 22, delay: 0.05 + i * 0.05 }}
                  className={cn("rounded-full border-2 border-outline px-2 py-px text-[12px] font-extrabold", celebratory(c.label) ? "rarity-badge-legendary" : c.label.startsWith("Combo") ? "bg-accent text-white" : CHIP[c.tone])}
                >
                  {c.label}
                  {c.delta !== undefined && c.delta !== 0 && <span> {c.kind === "money" ? money(c.delta, { sign: true }) : signed(c.delta)}</span>}
                </motion.li>
              ))}
            </ul>
          )}
        </motion.button>
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {response && (
        <motion.div
          key={seq}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c1730]/45 px-6"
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
            className="w-full max-w-[340px] overflow-hidden rounded-[22px] border-2 border-outline bg-raised text-center shadow-[0_5px_0_var(--outline)]"
          >
            <div className="max-h-[62dvh] overflow-y-auto px-5 pb-4 pt-5">
              {response.ok ? (
                <>
                  <p className="font-hand text-[22px] font-bold leading-snug text-ink">{response.result.headline}</p>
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
                    <p className="mt-3 rounded-2xl border-2 border-outline bg-social-soft px-3 py-2 font-hand text-[15px] text-ink">
                      “{response.result.line.text}”
                      {npcNames[response.result.line.npcId] && <span className="mt-0.5 block text-[12.5px] not-italic text-muted">{npcNames[response.result.line.npcId]}</span>}
                    </p>
                  )}
                  {response.result.changes.length > 0 && (
                    <ul className="mt-4 flex flex-wrap justify-center gap-1.5">
                      {response.result.changes.filter((c) => c.delta === undefined || c.delta !== 0).slice(0, 10).map((c, i) => (
                        <li key={i} className={cn("rounded-full border-2 border-outline px-2.5 py-0.5 text-[13px] font-extrabold", CHIP[c.tone])}>
                          {c.label}
                          {c.delta !== undefined && c.delta !== 0 && <span> {c.kind === "money" ? money(c.delta, { sign: true }) : signed(c.delta)}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <>
                  <p className="font-hand text-[20px] font-bold text-ink">Not right now</p>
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
              className="btn-steel m-3 mt-1 block w-[calc(100%-1.5rem)] rounded-full py-3 text-[17px] focus-visible:outline-offset-2"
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

const celebratory = (label: string) => label.startsWith("Level up") || label.startsWith("Combo x3") || label.startsWith("Combo x5") || label.startsWith("Combo x8");
