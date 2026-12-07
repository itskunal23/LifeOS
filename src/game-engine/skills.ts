import { INTEREST_BY_KEY, SKILL_BY_KEY } from "@/content/skills";
import { change, exactLevel, type Tx } from "./state";
import type { GameState, SkillKey } from "./types";


/** Learning-rate multiplier from interests, traits and current wellbeing. */
export function learningRate(state: GameState, key: SkillKey): number {
  let rate = 1;
  const interested = state.interests.some((i) => INTEREST_BY_KEY[i.interestKey]?.skills.includes(key));
  if (interested) rate += 0.2;
  const t = state.character.traits;
  if (key === "creativity") rate += (t.openness - 50) / 250;
  if (key === "communication" || key === "leadership") rate += (t.extraversion - 50) / 300;
  rate += (t.conscientiousness - 50) / 400;
  // Exhaustion and stress make learning less efficient.
  if (state.character.energy < 25) rate -= 0.2;
  if (state.character.stress > 75) rate -= 0.15;
  if (state.character.wellbeing > 70) rate += 0.05;
  return Math.max(0.4, rate);
}

export function gainSkill(tx: Tx, key: SkillKey, baseXp: number): number {
  const { state } = tx;
  let row = state.skills.find((s) => s.skillKey === key);
  if (!row) {
    row = { id: tx.ctx.newId(), saveId: state.save.id, skillKey: key, xp: 0 };
    state.skills.push(row);
  }
  const gained = baseXp > 0 ? baseXp * learningRate(state, key) : baseXp;
  const before = exactLevel(row.xp);
  row.xp = Math.max(0, Math.round((row.xp + gained) * 10) / 10);
  const delta = Math.round((exactLevel(row.xp) - before) * 10) / 10;
  if (delta !== 0) {
    change(tx, { kind: "skill", label: SKILL_BY_KEY[key].name, delta, tone: delta > 0 ? "positive" : "negative" });
    // Every ten levels is a milestone worth a moment: the UI celebrates "Level up" chips.
    const tier = Math.floor(exactLevel(row.xp) / 10);
    if (delta > 0 && tier > Math.floor(before / 10)) change(tx, { kind: "skill", label: `Level up: ${SKILL_BY_KEY[key].name} ${tier * 10}`, tone: "positive" });
  }
  return delta;
}
