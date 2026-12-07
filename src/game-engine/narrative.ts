import { NPC_BY_KEY, type DialogueBank } from "@/content/npcs";
import { narrativeContextOf, type NarrativeContext } from "./identity";
import { stablePick } from "./rng";
import type { GameState, Npc } from "./types";

// Narrative provider abstraction. Text generation never changes game state: the engine
// decides outcomes first, then asks a provider to phrase them. The template provider is
// the default and needs no API key; an AI-backed provider can implement the same
// interface (see "AI narrative" in docs/DEVELOPMENT.md) and must fall back to templates.

export interface NarrativeProvider {
  /**
   * `context` is what the player chose to share about themselves (see identity.ts). A provider
   * may use it for phrasing only, never to change an outcome or assume anything about them.
   */
  npcLine(npc: Npc, category: keyof DialogueBank, seedKey: string, vars?: Record<string, string>, context?: NarrativeContext): string;
}

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);
}

export const templateNarrative: NarrativeProvider = {
  npcLine(npc, category, seedKey, vars = {}) {
    const bank = NPC_BY_KEY[npc.npcKey]?.lines;
    const lines = bank?.[category] ?? bank?.chatGood ?? ["…"];
    return fill(stablePick(lines, `${npc.npcKey}:${category}:${seedKey}`), vars);
  },
};

let provider: NarrativeProvider = templateNarrative;

export function narrative(): NarrativeProvider {
  return provider;
}

/** Test/extension hook. */
export function setNarrativeProvider(p: NarrativeProvider) {
  provider = p;
}

export function lineFor(state: GameState, npc: Npc, category: keyof DialogueBank): string {
  return narrative().npcLine(npc, category, `${state.save.day}:${state.save.rngCounter}`, { player: state.character.firstName }, narrativeContextOf(state.character));
}

export function pronoun(p: "he" | "she" | "they", form: "subj" | "obj" | "poss"): string {
  const table = {
    he: { subj: "he", obj: "him", poss: "his" },
    she: { subj: "she", obj: "her", poss: "her" },
    they: { subj: "they", obj: "them", poss: "their" },
  } as const;
  return table[p][form];
}
