import { create } from "zustand";
import type { ActionResponse } from "@/server/game-service";

interface ResultState {
  response: ActionResponse | null;
  /** Routine outcome: shown as a toast that clears itself, not a card you must dismiss. */
  minor: boolean;
  seq: number;
  /** Modal overlays (sheets, event pop-ups) on screen. Each shows results itself, above its backdrop. */
  overlays: number;
  /** A tab the player just tapped ("today" or a sheet key), shown as placeholders until it arrives. */
  opening: { key: string; title: string } | null;
  /** What a tapped action is expected to cost, shown the instant it's tapped while the server works. */
  anticipated: { seq: number; energy: number; costCents: number } | null;
  /** The result being shown was already "paid" by an anticipation, so its money cost isn't floated twice. */
  prepaid: boolean;
  anticipate: (a: { energy: number; costCents: number }) => void;
  show: (r: ActionResponse, minor?: boolean, prepaid?: boolean) => void;
  clear: () => void;
  overlayMounted: () => () => void;
  setOpening: (o: ResultState["opening"]) => void;
}

/** The last action's outcome, shown in the result panel until dismissed or replaced. */
export const useResultStore = create<ResultState>((set) => ({
  response: null,
  minor: false,
  seq: 0,
  overlays: 0,
  opening: null,
  anticipated: null,
  prepaid: false,
  anticipate: (a) => set((s) => ({ anticipated: { seq: (s.anticipated?.seq ?? 0) + 1, ...a } })),
  show: (response, minor = false, prepaid = false) => set((s) => ({ response, minor: minor && response.ok, seq: s.seq + 1, prepaid })),
  clear: () => set({ response: null }),
  overlayMounted: () => {
    set((s) => ({ overlays: s.overlays + 1 }));
    return () => set((s) => ({ overlays: Math.max(0, s.overlays - 1) }));
  },
  setOpening: (opening) => set({ opening }),
}));
