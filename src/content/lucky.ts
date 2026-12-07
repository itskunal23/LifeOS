import { earn, spend } from "@/game-engine/finance";
import { roll } from "@/game-engine/rng";
import { gainSkill } from "@/game-engine/skills";
import { adjustStat, cash, type Tx } from "@/game-engine/state";
import { addStory } from "@/game-engine/story";

// Lucky breaks: any ordinary activity has a small chance of something unexpected happening.
// Most are good, a few sting, and one is a jackpot. Variable rewards keep routine play
// surprising; everything here is earned by playing, never bought.

export const LUCKY_CHANCE = 0.07;

interface LuckyDef {
  key: string;
  weight: number;
  tone: "positive" | "negative";
  apply: (tx: Tx) => string;
}

const LUCKY: readonly LuckyDef[] = [
  { key: "coat_cash", weight: 5, tone: "positive", apply: (tx) => (earn(tx, 20_00, "found", "Found in an old coat pocket"), "You find $20 in a coat pocket you'd forgotten about. Past you is a hero.") },
  { key: "free_coffee", weight: 4, tone: "positive", apply: (tx) => (adjustStat(tx, "energy", 15), "Someone ahead of you in the queue paid for your coffee and left before you could thank them.") },
  { key: "compliment", weight: 5, tone: "positive", apply: (tx) => (adjustStat(tx, "wellbeing", 6), "A stranger stops you to say they love your jacket. You think about it all day.") },
  { key: "clicked", weight: 4, tone: "positive", apply: (tx) => (gainSkill(tx, "analysis", 12), "Out of nowhere, something from last week's lecture suddenly clicks. You feel like a genius for an hour.") },
  { key: "idea", weight: 3, tone: "positive", apply: (tx) => (gainSkill(tx, "creativity", 12), "You get a brilliant idea in the shower of all places and write it on the mirror in steam.") },
  { key: "payback", weight: 3, tone: "positive", apply: (tx) => (earn(tx, 40_00, "gift", "Paid back a forgotten loan"), "Someone from orientation week pays back the $40 you'd completely forgotten lending them.") },
  { key: "raffle", weight: 0.6, tone: "positive", apply: (tx) => {
    earn(tx, 1_000_00, "winnings", "Campus charity raffle");
    addStory(tx, { category: "finance", title: "Won the campus raffle", body: "A $2 ticket you bought to be polite won $1,000.", significance: 3 });
    return "JACKPOT. The $2 raffle ticket you bought to be polite has won the campus charity draw. $1,000.";
  } },
  { key: "cracked_phone", weight: 2, tone: "negative", apply: (tx) => (spend(tx, Math.min(90_00, Math.max(0, cash(tx.state))), "repairs", "Phone screen repair"), "Your phone slides off the table and lands face-down. The crack looks like a map of Larkhaven. $90 to fix.") },
  { key: "soaked", weight: 2, tone: "negative", apply: (tx) => (adjustStat(tx, "wellbeing", -4), "A bus drives through a puddle at exactly the wrong moment. You are now part of the harbour.") },
];

/** Rolls for a lucky break after an activity. Returns the outcome line and its tone, or null. */
export function rollLucky(tx: Tx): { text: string; tone: "positive" | "negative"; jackpot: boolean } | null {
  // A "lucky star" start nearly doubles the odds for the whole life.
  if (roll(tx.state) >= (tx.state.character.flags.luckyStar ? 0.12 : LUCKY_CHANCE)) return null;
  const total = LUCKY.reduce((s, l) => s + l.weight, 0);
  let r = roll(tx.state) * total;
  for (const l of LUCKY) {
    r -= l.weight;
    if (r <= 0) return { text: l.apply(tx), tone: l.tone, jackpot: l.key === "raffle" };
  }
  return null;
}
