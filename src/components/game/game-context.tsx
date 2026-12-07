"use client";
import { createContext, useCallback, useContext, useTransition } from "react";
import { act } from "@/app/actions";
import type { ActionInput } from "@/game-engine/actions";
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
  const run = useCallback(
    (action: ActionInput, opts: { quiet?: boolean; onDone?: (ok: boolean) => void } = {}) => {
      if (!saveId) return;
      startTransition(async () => {
        const res = await act(saveId, action, crypto.randomUUID());
        if (!opts.quiet || !res.ok) show(res);
        opts.onDone?.(res.ok);
      });
    },
    [saveId, show],
  );
  return { run, pending };
}
