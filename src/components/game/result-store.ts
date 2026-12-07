import { create } from "zustand";
import type { ActionResponse } from "@/server/game-service";
import type { SheetKey } from "@/lib/sheets";

interface ResultState {
  response: ActionResponse | null;
  seq: number;
  /** Modal overlays (sheets, event pop-ups) on screen. Each shows results itself, above its backdrop. */
  overlays: number;
  /** A sheet the player just tapped, shown as an empty shell until its content arrives. */
  opening: { key: SheetKey; title: string } | null;
  show: (r: ActionResponse) => void;
  clear: () => void;
  overlayMounted: () => () => void;
  setOpening: (o: ResultState["opening"]) => void;
}

/** The last action's outcome, shown in the result panel until dismissed or replaced. */
export const useResultStore = create<ResultState>((set) => ({
  response: null,
  seq: 0,
  overlays: 0,
  opening: null,
  show: (response) => set((s) => ({ response, seq: s.seq + 1 })),
  clear: () => set({ response: null }),
  overlayMounted: () => {
    set((s) => ({ overlays: s.overlays + 1 }));
    return () => set((s) => ({ overlays: Math.max(0, s.overlays - 1) }));
  },
  setOpening: (opening) => set({ opening }),
}));
