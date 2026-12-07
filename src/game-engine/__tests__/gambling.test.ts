import { describe, expect, it } from "vitest";
import { EVENT_BY_KEY } from "@/content/events";
import { cash } from "../state";
import { newLife, testCtx, tryAct } from "./helpers";
import type { GameEvent } from "../types";

// The game must never teach that gambling pays. Across many lives, every bet loses money on
// average for a new player; the rare big win stays possible, but it's luck, not a strategy.

const BETS: [event: string, choice: string][] = [
  ["wild_scratchcard", "scratch"],
  ["wild_poker", "play"],
  ["wild_poker", "allin"],
  ["wild_token", "invest"],
];

/** Average cash change per play, with any single win capped at $1,000 so one rare jackpot
 *  can't swing the sample; and how often a win went over that cap. */
function play(eventKey: string, choiceKey: string, runs: number): { average: number; jackpots: number } {
  const base = newLife({}, "gamble-base").state;
  base.save.day = 20;
  base.save.hour = 10;
  base.accounts[0]!.balanceCents = 10_000_00;
  let total = 0;
  let jackpots = 0;
  for (let i = 0; i < runs; i++) {
    const state = structuredClone(base);
    state.save.seed = `gamble-${eventKey}-${i}`;
    state.save.rngCounter = 0;
    const ev: GameEvent = { id: "ev", saveId: state.save.id, eventKey, day: 20, status: "pending", context: {}, choiceKey: null, resolvedDay: null, expiresDay: 21, outcome: null };
    state.events.push(ev);
    const before = cash(state);
    const out = tryAct(state, { type: "choose", eventId: "ev", choiceKey }, testCtx(`g${i}`));
    if (!out.result.ok) throw new Error(`${eventKey}/${choiceKey}: ${out.result.reasons.join("; ")}`);
    const net = cash(out.state) - before;
    if (net > 1_000_00) jackpots += 1;
    total += Math.min(net, 1_000_00);
  }
  return { average: total / runs, jackpots: jackpots / runs };
}

describe("gambling", () => {
  for (const [eventKey, choiceKey] of BETS) {
    it(`${eventKey}/${choiceKey} loses money on average`, () => {
      expect(EVENT_BY_KEY[eventKey]?.contentNote).toMatch(/Gambling/);
      const { average, jackpots } = play(eventKey, choiceKey, 3000);
      expect(average).toBeLessThan(0);
      expect(jackpots).toBeLessThan(0.025);
    });
  }
});
