import { earn, spend } from "@/game-engine/finance";
import { meet, adjustRelationship } from "@/game-engine/relationships";
import { roll } from "@/game-engine/rng";
import { gainSkill } from "@/game-engine/skills";
import { adjustStat, npcByKey, type Tx } from "@/game-engine/state";

// Every new life rolls a twist on move-in day, from its seed. Most lives are ordinary; some
// start lucky, some start with a problem. It's the "what will I get this time?" of a new run.

export interface FortuneDef {
  key: string;
  rarity: "common" | "rare" | "legendary";
  weight: number;
  title: string;
  body: string;
  apply: (tx: Tx) => void;
}

export const FORTUNES: readonly FortuneDef[] = [
  { key: "ordinary", rarity: "common", weight: 30, title: "An ordinary start", body: "No luck, no disaster. Just you, a suitcase, and everything still possible.", apply: () => {} },
  { key: "early_bird", rarity: "common", weight: 10, title: "Born a morning person", body: "You wake up at 6:30 without an alarm. Your roommate considers this a personality flaw.", apply: (tx) => adjustStat(tx, "energy", 15) },
  { key: "bookworm", rarity: "common", weight: 10, title: "Read the whole reading list over summer", body: "Every book. Even the optional ones. You're a week ahead before term starts.", apply: (tx) => (gainSkill(tx, "analysis", 40), gainSkill(tx, "writing", 30)) },
  { key: "skimmed", rarity: "common", weight: 8, title: "Your card got skimmed at the station", body: "$120 gone before you'd even found your room. The bank says 3–5 working days. The bank is lying.", apply: (tx) => void spend(tx, 120_00, "loss", "Card skimmed at the station") },
  { key: "familiar_face", rarity: "rare", weight: 5, title: "You already know someone here", body: "Kofi from your old swim club is two floors up. Instant friend, instant 6am training invitations.", apply: (tx) => {
    const kofi = npcByKey(tx.state, "kofi");
    if (kofi) {
      meet(tx, kofi, "fenwick_hall");
      adjustRelationship(tx, kofi, { closeness: 22, trust: 15 }, "Old friends from swim club");
    }
  } },
  { key: "lucky_star", rarity: "rare", weight: 4, title: "Born under a lucky star", body: "Things just go your way. Small things, mostly. But often.", apply: (tx) => {
    tx.state.character.flags.luckyStar = true;
  } },
  { key: "scholarship", rarity: "rare", weight: 4, title: "A surprise scholarship", body: "A letter you'd forgotten applying for: the Harbourside Bursary, $2,000, \"for promise\".", apply: (tx) => earn(tx, 2_000_00, "scholarship", "Harbourside Bursary") },
  { key: "rich_godparent", rarity: "legendary", weight: 1, title: "Your godmother is quietly rich", body: "A card arrives on move-in day with a cheque for $5,000 and four words: \"Don't be sensible. Love, M.\"", apply: (tx) => earn(tx, 5_000_00, "gift", "From your godmother") },
];

export const FORTUNE_BY_KEY = Object.fromEntries(FORTUNES.map((f) => [f.key, f])) as Record<string, FortuneDef>;

/** Rolls and applies this life's twist. Deterministic for a given seed. */
export function rollFortune(tx: Tx): FortuneDef {
  const total = FORTUNES.reduce((s, f) => s + f.weight, 0);
  let r = roll(tx.state) * total;
  let chosen = FORTUNES[0]!;
  for (const f of FORTUNES) {
    r -= f.weight;
    if (r <= 0) {
      chosen = f;
      break;
    }
  }
  tx.state.character.flags.fortune = chosen.key;
  chosen.apply(tx);
  return chosen;
}
