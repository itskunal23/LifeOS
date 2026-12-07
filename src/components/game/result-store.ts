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
  show: (r: ActionResponse, minor?: boolean) => void;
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
  show: (response, minor = false) => set((s) => ({ response, minor: minor && response.ok, seq: s.seq + 1 })),
  clear: () => set({ response: null }),
  overlayMounted: () => {
    set((s) => ({ overlays: s.overlays + 1 }));
    return () => set((s) => ({ overlays: Math.max(0, s.overlays - 1) }));
  },
  setOpening: (opening) => set({ opening }),
}));
