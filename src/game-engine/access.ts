import { FALL_END } from "./time";
import type { GameState } from "./types";

// What a player may do depends on what they own. The server decides `fullGame` from the
// entitlements table; the engine only enforces it. Defaults to full access so tests and
// tools that don't care about monetization see the whole game.

export interface Access {
  fullGame: boolean;
}

export const FULL_ACCESS: Access = { fullGame: true };
export const FREE_ACCESS: Access = { fullGame: false };

/**
 * The free game is the first term: move-in, the first friendships, midterms, finals and the
 * first grades, which come out the day after term ends. Short enough to finish, long enough
 * to care about the people in it.
 */
export const FREE_DAY_LIMIT = FALL_END + 1;

export const FREE_LIMIT_REASON = "Your free first term is complete. Unlock the full game to keep living this life.";

/** Things that don't move the story forward stay available after the free term ends. */
const ALLOWED_AFTER_LIMIT = new Set(["read_messages", "react", "goal", "transfer", "identity", "direction"]);

export function freeTierOver(state: GameState, access: Access): boolean {
  return !access.fullGame && state.save.day >= FREE_DAY_LIMIT;
}

export function actionAllowed(state: GameState, access: Access, actionType: string): boolean {
  return !freeTierOver(state, access) || ALLOWED_AFTER_LIMIT.has(actionType);
}

/** The last day time may advance to. */
export function dayCap(access: Access): number {
  return access.fullGame ? Number.POSITIVE_INFINITY : FREE_DAY_LIMIT;
}
