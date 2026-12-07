import { createNewLife, type NewLifeInput } from "../create";
import { performAction, type ActionInput, type ActionResult } from "../actions";
import type { EngineContext, GameState } from "../types";

export function testCtx(prefix = "id"): EngineContext {
  let n = 0;
  return { newId: () => `${prefix}-${++n}` };
}

export const baseInput: NewLifeInput = {
  firstName: "Robin",
  lastName: "Avery",
  pronouns: "they",
  background: "first_gen",
  interests: ["technology", "startups"],
  tendencies: { conscientiousness: 1 },
  intendedMajor: "cs",
  goals: ["close_friend"],
};

export function newLife(overrides: Partial<NewLifeInput> = {}, seed = "seed-1"): { state: GameState; ctx: EngineContext } {
  const ctx = testCtx();
  return { state: createNewLife("save-1", seed, { ...baseInput, ...overrides }, ctx), ctx };
}

/** Runs an action and asserts it succeeded. */
export function act(state: GameState, action: ActionInput, ctx: EngineContext): { state: GameState; result: ActionResult } {
  const out = performAction(state, action, ctx);
  if (!out.result.ok) throw new Error(`Action ${JSON.stringify(action)} failed: ${out.result.reasons.join("; ")}`);
  return { state: out.state, result: out.result };
}

export function tryAct(state: GameState, action: ActionInput, ctx: EngineContext) {
  return performAction(state, action, ctx);
}

/** Resolve every pending event with its default (or first available) choice. */
export function clearEvents(state: GameState, ctx: EngineContext, prefer: Record<string, string> = {}): GameState {
  let s = state;
  for (let guard = 0; guard < 20; guard++) {
    const ev = s.events.find((e) => e.status === "pending");
    if (!ev) return s;
    const tryKeys = [prefer[ev.eventKey], "decline", "skip", "steady", "standard", "browse", "wing", "pass", "quiet", "slide", "space", "rest", "talk", "return", "readings", "accept", "message", "studio", "cs"].filter(Boolean) as string[];
    let done = false;
    for (const key of tryKeys) {
      const out = performAction(s, { type: "choose", eventId: ev.id, choiceKey: key }, ctx);
      if (out.result.ok) {
        s = out.state;
        done = true;
        break;
      }
    }
    if (!done) {
      // fall back: end the day so it expires
      s = performAction(s, { type: "end_day" }, ctx).state;
    }
  }
  return s;
}
