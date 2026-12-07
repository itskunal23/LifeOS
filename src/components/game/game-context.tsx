"use client";
import { createContext, useCallback, useContext, useTransition } from "react";
import { act } from "@/app/actions";
import type { ActionResponse } from "@/server/game-service";
import type { ActionInput } from "@/game-engine/actions";
import type { PreviewData } from "./preview";
import { useResultStore } from "./result-store";

const SaveContext = createContext<string | null>(null);

export function GameProvider({ saveId, children }: { saveId: string; children: React.ReactNode }) {
  return <SaveContext.Provider value={saveId}>{children}</SaveContext.Provider>;
}

/**
 * Sends one intent to the server. Each call gets a fresh idempotency key, so a retried
 * network request can never apply the same action twice. The server action revalidates
 * the route, so the screen re-renders from persisted state.
 */
export function useAct() {
  const saveId = useContext(SaveContext);
  const [pending, startTransition] = useTransition();
  const show = useResultStore((s) => s.show);
  const anticipate = useResultStore((s) => s.anticipate);
  const run = useCallback(
    (action: ActionInput, opts: { quiet?: boolean; onDone?: (ok: boolean) => void; expect?: PreviewData; prepaid?: boolean } = {}) => {
      if (!saveId) return;
      // Answer the tap at once with what it's known to cost; the server's full result follows.
      const energy = opts.expect?.energy ?? 0;
      const costCents = opts.expect?.costCents ?? 0;
      if (energy || costCents) anticipate({ energy, costCents });
      // A tiny tap on phones that support it (Android); everywhere else the button's own press animation answers.
      navigator.vibrate?.(8);
      startTransition(async () => {
        const res = await act(saveId, action, crypto.randomUUID());
        if (!opts.quiet || !res.ok) show(res, isMinor(action, res), opts.prepaid || costCents > 0);
        if (res.ok && (res.result.headline === "Jackpot!" || res.result.changes.some((c) => c.label.startsWith("Level up")))) navigator.vibrate?.([20, 40, 30]);
        opts.onDone?.(res.ok);
      });
    },
    [saveId, show, anticipate],
  );
  return { run, pending };
}

/** Everyday actions whose outcome is worth a glance, not a tap: no time passed, nobody spoke, nothing big changed. */
const ROUTINE_ACTIONS = new Set<ActionInput["type"]>(["activity", "travel", "work", "transfer", "goal", "club", "react", "message", "personal_day"]);
const BIG_CHANGES = new Set(["story", "career", "academic"]);

function isMinor(action: ActionInput, res: ActionResponse): boolean {
  if (!res.ok || !ROUTINE_ACTIONS.has(action.type)) return false;
  const r = res.result;
  return r.daysPassed === 0 && !r.focusEventId && !r.line && !r.changes.some((c) => BIG_CHANGES.has(c.kind));
}
