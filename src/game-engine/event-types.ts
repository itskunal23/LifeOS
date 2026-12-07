import type { Tx } from "./state";
import type { GameEvent, GameState } from "./types";

export type EventImportance = "minor" | "major" | "life";
export type EventCategory = "academic" | "social" | "career" | "finance" | "life" | "romance" | "health";

export interface ChoicePreview {
  hours?: number;
  costCents?: number;
  energy?: number;
  benefits: string[];
  risks: string[];
  /** describes uncertainty without revealing exact odds */
  certainty?: "certain" | "likely" | "uncertain" | "long shot";
}

export interface ChoiceDef {
  key: string;
  label: string;
  /** returns a reason string if the choice can't be taken right now */
  unavailable?: (s: GameState, ev: GameEvent) => string | null;
  preview: (s: GameState, ev: GameEvent) => ChoicePreview;
  /** applies consequences, returns the outcome text */
  resolve: (tx: Tx, ev: GameEvent) => string;
}

export type EventRarity = "common" | "rare" | "legendary";

export interface EventDef {
  key: string;
  /** Random events only: how special it is to see this one. Collected in My Life. */
  rarity?: EventRarity;
  /** a short content note shown on the card, for themes some players may want warning of */
  contentNote?: string;
  category: EventCategory;
  importance: EventImportance;
  /**
   * "condition": checked every morning, fires when `when` holds (respecting once/cooldown).
   * "random": eligible pool, at most one random event fires per day.
   * "manual": only created by other systems (applications, careers, NPC arcs).
   */
  trigger: "condition" | "random" | "manual";
  weight?: number;
  once?: boolean;
  cooldownDays?: number;
  /** days until the event expires and its default choice is applied; null = never */
  expiresIn?: number | null;
  when?: (s: GameState) => boolean;
  /** builds context for the event (e.g. which NPC); return null to skip firing */
  build?: (tx: Tx) => Record<string, string | number> | null;
  title: (s: GameState, ev: GameEvent) => string;
  body: (s: GameState, ev: GameEvent) => string;
  npcKey?: (s: GameState, ev: GameEvent) => string | null;
  choices: ChoiceDef[];
  defaultChoice?: string;
}
