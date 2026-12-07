"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useResultStore } from "./result-store";

const TONE = { positive: "text-positive", negative: "text-negative", neutral: "text-muted" } as const;

/** Shows what just happened: the narrative, any line spoken, and the concrete changes. */
export function ResultPanel({ npcNames }: { npcNames: Record<string, string> }) {
  const { response, seq, clear } = useResultStore();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!response) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && clear();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [response, clear]);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-3 md:bottom-6 md:left-auto md:right-6 md:justify-end">
      <AnimatePresence mode="wait">
        {response && (
          <motion.div
            key={seq}
            ref={ref}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
            className="pointer-events-auto w-full max-w-md rounded-lg border border-line bg-raised shadow-raised"
            role="status"
          >
            <div className="flex items-start gap-3 p-4 pb-3">
              <div className="min-w-0 flex-1">
                {response.ok ? (
                  <>
                    <p className="font-serif text-[19px] leading-snug text-ink">{response.result.headline}</p>
                    {response.result.daysPassed > 0 && (
                      <p className="mt-0.5 font-mono text-[11px] text-faint">
                        {response.result.daysPassed} day{response.result.daysPassed === 1 ? "" : "s"} passed
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-[14px] font-medium text-ink">Not right now</p>
                )}
              </div>
              <button type="button" onClick={clear} aria-label="Dismiss" className="-m-1 rounded p-1 text-faint hover:text-ink">
                <X className="size-4" />
              </button>
            </div>
            <div className="max-h-[42vh] overflow-y-auto px-4 pb-4">
              {response.ok ? (
                <>
                  {response.result.narrative.length > 0 && (
                    <div className="space-y-2 text-[14px] leading-relaxed text-ink-soft">
                      {response.result.narrative.slice(0, 6).map((n, i) => (
                        <p key={i}>{n}</p>
                      ))}
                    </div>
                  )}
                  {response.result.line && (
                    <blockquote className="mt-3 border-l-2 border-accent pl-3 font-serif text-[15px] italic text-ink-soft">
                      “{response.result.line.text}”
                      {npcNames[response.result.line.npcId] && <span className="mt-0.5 block font-sans text-[12px] not-italic text-muted">{npcNames[response.result.line.npcId]}</span>}
                    </blockquote>
                  )}
                  {response.result.changes.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3 font-mono text-[11.5px]">
                      {response.result.changes.slice(0, 12).map((c, i) => (
                        <li key={i} className={cn(TONE[c.tone])}>
                          {c.label}
                          {c.delta !== undefined && c.kind !== "money" && <span> {c.delta > 0 ? `+${round(c.delta)}` : round(c.delta)}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {response.result.focusEventId && <p className="mt-3 text-[12.5px] font-medium text-accent">A decision is waiting for you on Today.</p>}
                </>
              ) : (
                <ul className="space-y-1 text-[13.5px] text-ink-soft">
                  {response.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function round(n: number) {
  return Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
}
