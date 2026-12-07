import { adjustStat, change, type Tx } from "./state";

// Momentum: every hands-on thing you do in a day builds a combo. Small, predictable rewards
// at 3, 5 and 8 make a busy day feel good to play, and the count resets each morning.

const REWARDS: Record<number, { label: string; apply: (tx: Tx) => void }> = {
  3: { label: "Combo x3: in the zone", apply: (tx) => adjustStat(tx, "wellbeing", 3) },
  5: { label: "Combo x5: second wind", apply: (tx) => adjustStat(tx, "energy", 12) },
  8: { label: "Combo x8: unstoppable", apply: (tx) => (adjustStat(tx, "stress", -8), adjustStat(tx, "wellbeing", 5)) },
};

/** Counts one hands-on action toward today's combo and pays out at the milestones. */
export function addMomentum(tx: Tx): number {
  const f = tx.state.character.flags;
  const n = f.comboDay === tx.state.save.day ? Number(f.comboCount ?? 0) + 1 : 1;
  f.comboDay = tx.state.save.day;
  f.comboCount = n;
  const reward = REWARDS[n];
  if (reward) {
    reward.apply(tx);
    change(tx, { kind: "time", label: reward.label, tone: "positive" });
  } else if (n >= 2) {
    change(tx, { kind: "time", label: `Combo x${n}`, tone: "neutral" });
  }
  return n;
}
