import { create } from "zustand";
import type { ActionResponse } from "@/server/game-service";

interface ResultState {
  response: ActionResponse | null;
  seq: number;
  show: (r: ActionResponse) => void;
  clear: () => void;
}

/** The last action's outcome, shown in the result panel until dismissed or replaced. */
export const useResultStore = create<ResultState>((set) => ({
  response: null,
  seq: 0,
  show: (response) => set((s) => ({ response, seq: s.seq + 1 })),
  clear: () => set({ response: null }),
}));
