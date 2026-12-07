import { ACHIEVEMENT_BY_KEY, GOAL_BY_KEY } from "@/content/achievements";
import { account, change, playerAge, skillLevel, type Tx } from "./state";
import type { StoryCategory } from "./types";

export function addStory(
  tx: Tx,
  entry: { category: StoryCategory; title: string; body: string; significance: 1 | 2 | 3; npcId?: string | null },
) {
  const { state } = tx;
  state.story.push({
    id: tx.ctx.newId(),
    saveId: state.save.id,
    day: state.save.day,
    age: playerAge(state),
    category: entry.category,
    title: entry.title,
    body: entry.body,
    significance: entry.significance,
    npcId: entry.npcId ?? null,
  });
  if (entry.significance >= 2) change(tx, { kind: "story", label: entry.title, tone: "neutral" });
}

export function hasAchievement(tx: Tx, key: string): boolean {
  return tx.state.achievements.some((a) => a.achievementKey === key);
}

export function award(tx: Tx, key: string) {
  if (hasAchievement(tx, key)) return;
  const def = ACHIEVEMENT_BY_KEY[key];
  if (!def) return;
  tx.state.achievements.push({ id: tx.ctx.newId(), saveId: tx.state.save.id, achievementKey: key, day: tx.state.save.day });
  tx.state.story.push({
    id: tx.ctx.newId(),
    saveId: tx.state.save.id,
    day: tx.state.save.day,
    age: playerAge(tx.state),
    category: "achievement",
    title: def.name,
    body: def.description,
    significance: 1,
    npcId: null,
  });
  // Achievements are shown even during autopilot — they're rare and worth surfacing.
  tx.changes.push({ kind: "story", label: `Achievement: ${def.name}`, tone: "positive" });
}

/** Cheap, state-derived achievement checks run after every action. */
export function checkAchievements(tx: Tx) {
  const s = tx.state;
  if (s.relationships.some((r) => ["friend", "close_friend", "dating", "partner"].includes(r.status))) award(tx, "first_friend");
  if (s.relationships.some((r) => ["close_friend", "partner"].includes(r.status))) award(tx, "close_friend");
  if (s.relationships.some((r) => r.status === "dating" || r.status === "partner")) award(tx, "in_love");
  if ((account(s, "savings")?.balanceCents ?? 0) >= 5_000_00) award(tx, "savings_5k");
  if (skillLevel(s, "fitness") >= 60) award(tx, "fit");
  if (s.transactions.some((t) => t.category === "income" && t.amountCents > 0)) award(tx, "first_paycheck");
}

export function checkGoals(tx: Tx) {
  for (const g of tx.state.goals) {
    if (g.status !== "active") continue;
    const def = GOAL_BY_KEY[g.goalKey];
    if (def?.check(tx.state)) {
      g.status = "completed";
      g.completedDay = tx.state.save.day;
      addStory(tx, { category: "life", title: `Goal reached: ${def.name}`, body: def.description, significance: 2 });
    }
  }
}
