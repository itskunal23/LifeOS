import type { EventDef } from "@/game-engine/event-types";
import { canAfford, earn, spend } from "@/game-engine/finance";
import { adjustRelationship, meet, remember } from "@/game-engine/relationships";
import { chance, pick, roll } from "@/game-engine/rng";
import { gainSkill } from "@/game-engine/skills";
import { adjustStat, clamp, isStudent, npcByKey, relationshipFor, skillLevel, type Tx } from "@/game-engine/state";
import { addStory } from "@/game-engine/story";
import { isWeekend, weekday } from "@/game-engine/time";
import type { GameState, Npc } from "@/game-engine/types";

// Wild cards: the "anything can happen" layer. Rare and legendary moments are deliberately
// unlikely, so finding one feels like a pull on a slot machine that paid out. Every event
// has a "pass" choice so autopilot and players in a hurry can always move on.
// Rarity sets the weight: common 1, rare 0.4, legendary 0.12.

const met = (s: GameState, key: string) => {
  const n = npcByKey(s, key);
  return !!n && relationshipFor(s, n.id)?.metDay != null;
};

function closestMet(s: GameState): Npc | undefined {
  return s.npcs
    .map((n) => ({ n, rel: relationshipFor(s, n.id) }))
    .filter((x) => x.rel?.metDay != null && x.n.status === "active")
    .sort((a, b) => (b.rel?.closeness ?? 0) - (a.rel?.closeness ?? 0))[0]?.n;
}

function hours(tx: Tx, h: number) {
  tx.state.save.hour = Math.min(24, tx.state.save.hour + h);
}

/** A skill-weighted coin: 0.5 at the given difficulty, better as you improve. */
function odds(s: GameState, skill: Parameters<typeof skillLevel>[1], difficulty: number) {
  return clamp(0.5 + (skillLevel(s, skill) - difficulty) / 60, 0.1, 0.9);
}

const pass = (label: string, text: string, benefits: string[] = []): EventDef["choices"][number] => ({
  key: "pass",
  label,
  preview: () => ({ benefits, risks: [], certainty: "certain" }),
  resolve: () => text,
});

const scratchCard: EventDef = {
  key: "wild_scratchcard",
  contentNote: "Gambling",
  rarity: "common",
  category: "finance",
  importance: "minor",
  trigger: "random",
  weight: 0.8,
  cooldownDays: 40,
  expiresIn: 1,
  when: (s) => s.save.day > 3,
  title: () => "A scratch card on the counter",
  body: () => "The corner shop has a new scratch card by the till: gold foil, a cartoon gull, TOP PRIZE $10,000. The man behind the counter taps it. \"Feeling lucky?\"",
  defaultChoice: "pass",
  choices: [
    {
      key: "scratch",
      label: "Buy one for $5",
      unavailable: (s) => (canAfford({ state: s }, 5_00) ? null : "You can't spare $5 right now."),
      preview: () => ({ costCents: 5_00, benefits: ["A tiny chance of something big"], risks: ["Most cards win nothing"], certainty: "long shot" }),
      resolve: (tx) => {
        spend(tx, 5_00, "fun", "Scratch card");
        const r = roll(tx.state);
        // Like a real one, it pays back less than it costs: about $3.60 per $5 on average.
        if (r < 0.0002) {
          earn(tx, 10_000_00, "winnings", "Scratch card: TOP PRIZE");
          adjustStat(tx, "wellbeing", 20);
          addStory(tx, { category: "finance", title: "Won $10,000 on a scratch card", body: "Three gulls in a row. The man behind the counter had to call head office to believe it.", significance: 3 });
          return "Gull. Gull. You stop breathing. GULL. The man behind the counter reads it twice, phones someone, and then shakes your hand for a very long time. $10,000.";
        }
        if (r < 0.002) {
          earn(tx, 250_00, "winnings", "Scratch card win");
          adjustStat(tx, "wellbeing", 8);
          addStory(tx, { category: "finance", title: "Won $250 on a scratch card", body: "Five dollars became two hundred and fifty. You told everyone.", significance: 2 });
          return "Two gulls and a gold anchor. $250. You walk out trying very hard to look normal.";
        }
        if (r < 0.12) {
          earn(tx, 10_00, "winnings", "Scratch card win");
          return "$10! You've doubled your money. The man behind the counter suggests buying two more. You notice he would.";
        }
        return "Nothing. One gull, one anchor, one crab looking smug. You keep the card as a bookmark.";
      },
    },
    pass("Keep your fiver", "The gull on the card watches you leave. You'll never know.", ["$5 stays yours"]),
  ],
};

const pokerNight: EventDef = {
  key: "wild_poker",
  contentNote: "Gambling",
  rarity: "common",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 0.9,
  cooldownDays: 30,
  expiresIn: 1,
  when: (s) => isStudent(s) && [3, 4, 5].includes(weekday(s.save.day)) && s.save.hour <= 20,
  title: () => "Poker in the common room",
  body: () => "Someone's dad's poker set has appeared in the common room. $20 buy-in, a pot that's already looking serious, and a second-year in sunglasses who keeps saying \"read 'em and weep\" to nobody in particular.",
  defaultChoice: "pass",
  choices: [
    {
      key: "play",
      label: "Buy in for $20",
      unavailable: (s) => (canAfford({ state: s }, 20_00) ? null : "You can't cover the buy-in."),
      preview: (s) => ({ hours: 3, costCents: 20_00, benefits: ["Win the pot", "Analysis"], risks: ["Lose the $20"], certainty: odds(s, "analysis", 25) >= 0.55 ? "uncertain" : "long shot" }),
      resolve: (tx) => {
        spend(tx, 20_00, "fun", "Poker buy-in");
        hours(tx, 3);
        gainSkill(tx, "analysis", 6);
        gainSkill(tx, "communication", 4);
        if (chance(tx.state, odds(tx.state, "analysis", 25) * 0.6)) {
          const pot = 40_00 + Math.round(roll(tx.state) * 40_00);
          earn(tx, pot, "winnings", "Poker night pot");
          adjustStat(tx, "wellbeing", 5);
          return "You fold for an hour, then go all in on a pair of sevens. Sunglasses calls. Sunglasses had nothing. You take the whole pot and a new nickname.";
        }
        return "You were doing fine until the river card, which you'll be thinking about for a week. $20 well spent on a lesson.";
      },
    },
    {
      key: "allin",
      label: "Buy in for $20 and play every hand",
      unavailable: (s) => (canAfford({ state: s }, 20_00) ? null : "You can't cover the buy-in."),
      preview: () => ({ hours: 2, costCents: 20_00, benefits: ["A huge pot, maybe", "A legendary night"], risks: ["Out in ten minutes"], certainty: "long shot" }),
      resolve: (tx) => {
        spend(tx, 20_00, "fun", "Poker buy-in");
        hours(tx, 2);
        adjustStat(tx, "wellbeing", 3);
        // Playing every hand is how you lose: about $14 back per $20 on average.
        if (chance(tx.state, 0.08)) {
          earn(tx, 180_00, "winnings", "Poker night: took every chip");
          addStory(tx, { category: "life", title: "Cleaned out the common room poker game", body: "You played every hand like you knew something. You didn't. It worked anyway.", significance: 2 });
          return "You play every hand like a lunatic and somehow it works. By midnight you have every chip on the table and the sunglasses are yours too.";
        }
        return "You're out before the second round of toast. Very fun for about ten minutes.";
      },
    },
    pass("Watch, don't play", "You watch from the sofa. Sunglasses loses everything on a bluff. Free entertainment.", ["Keep your money"]),
  ],
};

const radioQuiz: EventDef = {
  key: "wild_radio",
  rarity: "rare",
  category: "life",
  importance: "minor",
  trigger: "random",
  weight: 0.4,
  cooldownDays: 120,
  expiresIn: 1,
  when: (s) => s.save.day > 10 && s.save.hour <= 18,
  title: () => "Harbour FM wants a caller",
  body: () => "\"Caller seven wins two hundred and fifty dollars!\" The local station's quiz is on in the Grindstone. You dial on a whim. It rings. Someone picks up. \"You're caller SEVEN!\"",
  defaultChoice: "pass",
  choices: [
    {
      key: "play",
      label: "Go for it, live on air",
      preview: (s) => ({ benefits: ["$250", "A tiny bit famous"], risks: ["Live embarrassment"], certainty: odds(s, "writing", 20) >= 0.55 ? "uncertain" : "long shot" }),
      resolve: (tx) => {
        gainSkill(tx, "communication", 6);
        if (chance(tx.state, odds(tx.state, "writing", 20))) {
          earn(tx, 250_00, "winnings", "Harbour FM phone-in quiz");
          adjustStat(tx, "wellbeing", 8);
          addStory(tx, { category: "life", title: "Won the Harbour FM quiz, live", body: "Larkhaven heard you name the capital of Mongolia with total confidence.", significance: 2 });
          return "\"What's the capital of Mongolia?\" \"ULAANBAATAR,\" you shout, and the whole café cheers. Luca gives you a free croissant and tells everyone he knew you first.";
        }
        adjustStat(tx, "wellbeing", -2);
        return "\"What's the capital of Australia?\" \"Sydney,\" you say, with confidence you will regret. The DJ makes a sad trombone noise. It's on the internet now.";
      },
    },
    pass("Hang up", "You panic and hang up. Caller eight wins. Caller eight sounds smug.", []),
  ],
};

const talentScout: EventDef = {
  key: "wild_talent_scout",
  rarity: "rare",
  category: "career",
  importance: "minor",
  trigger: "random",
  weight: 0.4,
  cooldownDays: 150,
  expiresIn: 2,
  when: (s) => s.save.day > 14 && [3, 4, 5].includes(weekday(s.save.day)),
  title: () => "A scout at the open mic",
  body: () => "Word on the floor chat: someone from a Larkhaven agency is at The Lantern's open mic tonight, looking for \"faces and voices\". The sign-up sheet has one slot left.",
  defaultChoice: "pass",
  choices: [
    {
      key: "perform",
      label: "Take the last slot",
      preview: (s) => ({ hours: 4, energy: 15, benefits: ["A paid gig, maybe", "Creativity", "A story either way"], risks: ["Public humiliation"], certainty: odds(s, "creativity", 30) >= 0.55 ? "uncertain" : "long shot" }),
      resolve: (tx) => {
        hours(tx, 4);
        adjustStat(tx, "energy", -15);
        gainSkill(tx, "creativity", 10);
        gainSkill(tx, "communication", 8);
        if (chance(tx.state, odds(tx.state, "creativity", 30) * 0.7)) {
          earn(tx, 300_00, "income", "Paid gig from the Lantern scout");
          adjustStat(tx, "wellbeing", 10);
          tx.state.character.flags.scouted = tx.state.save.day;
          addStory(tx, { category: "career", title: "Got scouted at an open mic", body: "Four minutes on a sticky stage turned into a business card and a paid gig.", significance: 3 });
          return "Your hands shake for the first thirty seconds, then something clicks. Afterwards a woman in a long coat gives you a card and a $300 gig next month. \"Don't change anything.\"";
        }
        return "You forget the second verse, improvise a third, and get a polite clap and one very loud whoop from the bar. The scout leaves early. The whoop guy buys you a drink.";
      },
    },
    pass("Stay home", "You hear the next day that the scout signed nobody. Or maybe they did. You'll never know.", []),
  ],
};

const mistakenIdentity: EventDef = {
  key: "wild_mistaken",
  rarity: "rare",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 0.35,
  once: true,
  expiresIn: 1,
  when: (s) => s.save.day > 20 && isWeekend(s.save.day + 1),
  title: () => "They think you're someone else",
  body: () => "A stranger in a very expensive coat grabs your arm on the harbour front. \"Oh my god, you came! Everyone's on the boat.\" They clearly think you're someone else. The boat is a yacht. There's a DJ on it.",
  defaultChoice: "pass",
  choices: [
    {
      key: "board",
      label: "Play along and get on the yacht",
      preview: () => ({ hours: 6, energy: 20, benefits: ["The night of your life, maybe"], risks: ["Being found out on open water"], certainty: "long shot" }),
      resolve: (tx) => {
        hours(tx, 6);
        adjustStat(tx, "energy", -20);
        gainSkill(tx, "communication", 12);
        if (chance(tx.state, 0.55)) {
          adjustStat(tx, "wellbeing", 14);
          addStory(tx, { category: "life", title: "Crashed a yacht party by accident", body: "Nobody ever worked out who you were. You were photographed with a minor celebrity and a lobster.", significance: 3 });
          return "Nobody asks who you are. You dance on a yacht, eat something with caviar on it, and end up in a group photo with a minor celebrity and a lobster. Best night of your life, under a false name.";
        }
        adjustStat(tx, "wellbeing", 4);
        addStory(tx, { category: "life", title: "Got thrown off a yacht", body: "Politely, at the first jetty. Still counts.", significance: 2 });
        return "You last forty minutes before the real guest arrives. They drop you at the next jetty, three miles from home, with a slice of cake in a napkin. Honestly worth it.";
      },
    },
    pass("Tell them the truth", "\"Oh. Oh no. Sorry!\" They hurry off. You watch the yacht's lights head out across the harbour.", ["No risk"]),
  ],
};

const strayDog: EventDef = {
  key: "wild_stray_dog",
  rarity: "common",
  category: "life",
  importance: "minor",
  trigger: "random",
  weight: 0.6,
  once: true,
  expiresIn: 2,
  when: (s) => s.save.day > 8,
  title: () => "A dog has chosen you",
  body: () => "A scruffy brown dog with one ear up and one ear down has followed you for six streets. No collar. When you stop, it sits. When you look at it, it wags its entire back half.",
  defaultChoice: "pass",
  choices: [
    {
      key: "owner",
      label: "Find its owner",
      preview: () => ({ hours: 2, benefits: ["Do the right thing", "Maybe a reward"], risks: [], certainty: "uncertain" }),
      resolve: (tx) => {
        hours(tx, 2);
        adjustStat(tx, "wellbeing", 5);
        if (chance(tx.state, 0.4)) {
          earn(tx, 150_00, "gift", "Reward for finding a lost dog");
          return "A sobbing pensioner on Gull Street has been looking for Biscuit for three days. She presses $150 into your hand and refuses to take it back.";
        }
        return "The vet scans a microchip and calls a very relieved family. The dog looks back at you once on the way out. You'll think about that ear for a while.";
      },
    },
    {
      key: "foster",
      label: "Look after it for a while",
      preview: () => ({ costCents: 60_00, benefits: ["Much better mood", "A friend who doesn't care about grades"], risks: ["Walks at 6am"], certainty: "certain" }),
      resolve: (tx) => {
        spend(tx, 60_00, "pets", "Dog food, lead and a bed");
        adjustStat(tx, "wellbeing", 12);
        adjustStat(tx, "stress", -8);
        gainSkill(tx, "fitness", 6);
        tx.state.character.flags.fosteredDog = tx.state.save.day;
        addStory(tx, { category: "life", title: "Fostered a stray dog", body: "One ear up, one ear down. Theo named it Compiler.", significance: 2 });
        return "Your hall pretends not to know about the dog. Theo names it Compiler. Within a week it has more friends on your floor than you do.";
      },
    },
    pass("Walk on", "You walk on. The dog watches you go, then follows someone else. It'll be fine. Probably.", []),
  ],
};

const regattaBet: EventDef = {
  key: "wild_regatta_bet",
  contentNote: "Gambling",
  rarity: "common",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 0.7,
  cooldownDays: 90,
  expiresIn: 2,
  npcKey: () => "kofi",
  when: (s) => met(s, "kofi") && s.save.day > 15,
  title: () => "Kofi wants a bet",
  body: () => "\"Fifty dollars says my boat beats Ashgrove on Saturday.\" Kofi is very confident. Ashgrove won by three lengths last year. Kofi says that was \"a different era\".",
  defaultChoice: "pass",
  choices: [
    {
      key: "bet",
      label: "Take the bet ($50)",
      unavailable: (s) => (canAfford({ state: s }, 50_00) ? null : "You can't cover $50."),
      preview: () => ({ costCents: 50_00, benefits: ["$100 back if Ashgrove wins", "Kofi"], risks: ["Lose $50"], certainty: "uncertain" }),
      resolve: (tx) => {
        const kofi = npcByKey(tx.state, "kofi")!;
        spend(tx, 50_00, "fun", "Bet with Kofi");
        adjustRelationship(tx, kofi, { closeness: 3 }, "Bet on the regatta");
        if (chance(tx.state, 0.5)) {
          earn(tx, 100_00, "winnings", "Won the regatta bet");
          return "Ashgrove wins by a length. Kofi pays up in coins, one at a time, maintaining eye contact throughout.";
        }
        return "Kofi's boat wins by a nose and he runs the length of the riverbank shouting your name. You're out $50 but you've never seen anyone so happy.";
      },
    },
    {
      key: "back",
      label: "Back Kofi instead",
      preview: () => ({ benefits: ["Kofi, a lot"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        const kofi = npcByKey(tx.state, "kofi")!;
        adjustRelationship(tx, kofi, { closeness: 6, trust: 4 }, "Believed in the boat");
        return "\"Finally, someone with vision.\" Kofi gives you a crushing hug and a spot on the riverbank with the team on Saturday.";
      },
    },
    pass("Stay out of it", "You stay neutral. Kofi calls you Switzerland for a week.", []),
  ],
};

const inheritance: EventDef = {
  key: "wild_inheritance",
  rarity: "legendary",
  category: "finance",
  importance: "major",
  trigger: "random",
  weight: 0.12,
  once: true,
  expiresIn: null,
  when: (s) => s.save.day > 30,
  title: () => "A letter from a solicitor",
  body: () => "A heavy cream envelope, addressed by hand. A great-aunt you met once, at a wedding, when you were six, has died and left you \"the contents of the enclosed\". There's a smaller sealed envelope inside, and a brass key.",
  defaultChoice: "pass",
  choices: [
    {
      key: "open",
      label: "Open it",
      preview: () => ({ benefits: ["Could be anything"], risks: [], certainty: "long shot" }),
      resolve: (tx) => {
        const outcome = pick(tx.state, ["money", "camera", "map"] as const);
        if (outcome === "money") {
          earn(tx, 4_000_00, "inheritance", "Great-aunt Winifred's bequest");
          addStory(tx, { category: "finance", title: "Inherited $4,000 from a great-aunt you barely knew", body: "\"For the one who looked bored at the wedding. Go somewhere.\"", significance: 3 });
          return "A cheque for $4,000 and a note in shaky handwriting: \"For the one who looked bored at the wedding. Go somewhere.\" You read it four times.";
        }
        if (outcome === "camera") {
          gainSkill(tx, "creativity", 20);
          tx.state.character.flags.vintageCamera = true;
          addStory(tx, { category: "life", title: "Inherited a 1962 rangefinder camera", body: "The brass key opened a box with a camera, forty rolls of film and a note: \"Take pictures of people, not things.\"", significance: 3 });
          return "The key opens a small box: a 1962 rangefinder camera, worth more than everything else you own, and a note. \"Take pictures of people, not things.\" Sol nearly faints when they see it.";
        }
        earn(tx, 600_00, "inheritance", "Great-aunt Winifred's bequest");
        gainSkill(tx, "writing", 15);
        addStory(tx, { category: "life", title: "Inherited a great-aunt's diaries", body: "Forty years of a stranger's life, and $600 for \"stamps\". She was a sailor, a smuggler and, briefly, a nun.", significance: 3 });
        return "Forty years of diaries and $600 \"for stamps\". You stay up until 3am. She was a sailor, possibly a smuggler, and briefly a nun. You come from interesting people.";
      },
    },
    pass("Put it in a drawer for now", "You put it in your desk drawer. You think about it more than you'd admit.", []),
  ],
};

const harbourToken: EventDef = {
  key: "wild_token",
  contentNote: "Gambling and risky investing",
  rarity: "rare",
  category: "finance",
  importance: "minor",
  trigger: "random",
  weight: 0.4,
  once: true,
  expiresIn: 2,
  npcKey: () => "jonah",
  when: (s) => met(s, "jonah") && s.save.day > 20,
  title: () => "Jonah has a tip",
  body: () => "Jonah, whispering in the library: \"HarbourCoin. A guy from the hackathon made it. It's at four cents. Put in two hundred and you could be retired by spring.\" He is completely serious.",
  defaultChoice: "pass",
  choices: [
    {
      key: "invest",
      label: "Put in $200",
      unavailable: (s) => (canAfford({ state: s }, 200_00) ? null : "You don't have $200 spare."),
      preview: () => ({ costCents: 200_00, benefits: ["Could multiply"], risks: ["Coins like this usually go to zero"], certainty: "long shot" }),
      resolve: (tx) => {
        spend(tx, 200_00, "investment", "HarbourCoin");
        const r = roll(tx.state);
        // A pump-and-dump: about $125 back per $200 on average, and most people lose it all.
        if (r < 0.02) {
          earn(tx, 3_000_00, "investment", "Sold HarbourCoin at the peak");
          addStory(tx, { category: "finance", title: "Turned $200 into $3,000 on HarbourCoin", body: "You sold at the exact peak by pure accident, while trying to check the price.", significance: 3 });
          return "HarbourCoin goes up 1,400% in a week. You sell by accident while trying to check the price, at the exact peak. $3,000. Jonah held. Jonah lost everything. You buy him dinner.";
        }
        if (r < 0.15) {
          earn(tx, 500_00, "investment", "Sold HarbourCoin");
          return "It doubles, then doubles again. You panic-sell at $500. A day later it's worth nothing. You have never felt smarter.";
        }
        return "HarbourCoin's creator \"moves to Portugal\" on Thursday. The coin is now worth less than the electricity it took to make it. Jonah says this is \"a learning experience\".";
      },
    },
    pass("Tell him it sounds like a scam", "\"It's not a scam, it's a community.\" HarbourCoin collapses on Thursday. Jonah never mentions it again.", ["Keep your money"]),
  ],
};

const blackout: EventDef = {
  key: "wild_blackout",
  rarity: "common",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 0.6,
  cooldownDays: 200,
  expiresIn: 1,
  when: (s) => isStudent(s) && s.save.day > 6 && s.save.hour <= 18,
  title: () => "Campus blackout",
  body: () => "At 6pm every light on campus goes out at once. Phones are on torch mode, someone in Fenwick has a guitar, and the floor above is already shouting \"CANDLE PARTY\".",
  defaultChoice: "pass",
  choices: [
    {
      key: "party",
      label: "Join the candle party",
      preview: () => ({ hours: 4, benefits: ["Meet people", "Much better mood"], risks: [], certainty: "likely" }),
      resolve: (tx) => {
        hours(tx, 4);
        adjustStat(tx, "wellbeing", 8);
        adjustStat(tx, "stress", -6);
        gainSkill(tx, "communication", 8);
        const theo = npcByKey(tx.state, "theo");
        const maren = npcByKey(tx.state, "maren");
        for (const n of [theo, maren]) if (n) adjustRelationship(tx, n, { closeness: 4 }, "Candle party in the blackout");
        const sol = npcByKey(tx.state, "sol");
        if (sol && !met(tx.state, "sol")) {
          meet(tx, sol, "fenwick_hall");
          return "Thirty people, a guitar, and a ghost-story competition. Someone called Sol tells one so good the whole corridor screams. You've made a new friend in the dark.";
        }
        return "Thirty people, a guitar, and a ghost-story competition that gets genuinely scary. When the lights come back at midnight, everyone boos.";
      },
    },
    pass("Go to bed early", "You sleep eleven hours. The best sleep of the term.", ["Energy"]),
  ],
};

const filmExtra: EventDef = {
  key: "wild_film_extra",
  rarity: "rare",
  category: "career",
  importance: "minor",
  trigger: "random",
  weight: 0.4,
  cooldownDays: 200,
  expiresIn: 1,
  when: (s) => s.save.day > 12 && isWeekend(s.save.day),
  title: () => "A film crew needs extras",
  body: () => "A film crew has taken over Old Town and someone with a clipboard is grabbing passers-by. \"Background artist, $120, all day, wear something boring.\"",
  defaultChoice: "pass",
  choices: [
    {
      key: "extra",
      label: "Sign up for the day",
      preview: () => ({ hours: 8, energy: 15, benefits: ["$120", "A brush with fame"], risks: ["A very long day"], certainty: "likely" }),
      resolve: (tx) => {
        hours(tx, 8);
        adjustStat(tx, "energy", -15);
        earn(tx, 120_00, "income", "Day as a film extra");
        gainSkill(tx, "creativity", 6);
        if (chance(tx.state, 0.15)) {
          earn(tx, 400_00, "income", "Upgraded to a speaking line");
          addStory(tx, { category: "career", title: "Got a line in a film", body: "\"Excuse me, is this the ferry?\" Five words. You're in the credits.", significance: 3 });
          return "The actor playing \"Ferry Passenger 2\" has food poisoning. The director points at you. Five words, eleven takes, an extra $400 and your name in the credits.";
        }
        return "Eight hours of walking past the same café pretending to be interested in a newspaper. You're visible for half a second in the trailer. You'll pause it for everyone.";
      },
    },
    pass("Keep walking", "You walk around the set. Later you see the film's poster and wonder.", []),
  ],
};

const meteorShower: EventDef = {
  key: "wild_meteor",
  rarity: "legendary",
  category: "romance",
  importance: "major",
  trigger: "random",
  weight: 0.12,
  once: true,
  expiresIn: 1,
  npcKey: (s) => closestMet(s)?.npcKey ?? null,
  when: (s) => s.save.day > 14 && !!closestMet(s),
  build: (tx) => {
    const n = closestMet(tx.state);
    return n ? { npcId: n.id } : null;
  },
  title: () => "The best meteor shower in fifty years",
  body: (s, ev) => {
    const n = s.npcs.find((x) => x.id === ev.context.npcId);
    return `Tonight, apparently, the sky is going to fall. The news says it's the best meteor shower in fifty years, and Ridgeline is the darkest spot in Larkhaven. ${n ? `${n.firstName} texts: "are you seeing this?? come up the hill"` : ""}`;
  },
  defaultChoice: "pass",
  choices: [
    {
      key: "together",
      label: "Go up the hill together",
      preview: () => ({ hours: 4, energy: 10, benefits: ["A night you'll both remember"], risks: ["Feelings"], certainty: "certain" }),
      resolve: (tx, ev) => {
        const n = tx.state.npcs.find((x) => x.id === ev.context.npcId);
        hours(tx, 4);
        adjustStat(tx, "energy", -10);
        adjustStat(tx, "wellbeing", 12);
        if (!n) return "You lie on the cold grass and count 214 shooting stars. You run out of wishes at 40.";
        adjustRelationship(tx, n, { closeness: 14, trust: 8, romance: chance(tx.state, 0.4) ? 12 : 0 }, "Watched the meteor shower together");
        remember(tx, n, "shared", `Watched the meteor shower on Ridgeline with ${tx.state.character.firstName}.`, 5);
        addStory(tx, { category: "relationships", title: `Watched the sky fall with ${n.firstName}`, body: "Two hundred shooting stars and one blanket.", significance: 3, npcId: n.id });
        return `You and ${n.firstName} lie on one blanket on the cold grass and count shooting stars until you lose count. Somewhere around 200, ${n.firstName} says something quiet you'll remember for a long time.`;
      },
    },
    {
      key: "alone",
      label: "Go alone",
      preview: () => ({ hours: 3, benefits: ["Much better mood", "Perspective"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        hours(tx, 3);
        adjustStat(tx, "wellbeing", 10);
        adjustStat(tx, "stress", -10);
        addStory(tx, { category: "life", title: "Watched the meteor shower alone", body: "Just you, a hill and the whole sky.", significance: 2 });
        return "Just you, a hill, and the whole sky coming apart quietly. Your problems feel very small for about three hours.";
      },
    },
    pass("Stay in and study", "You hear about it all week. Everyone saw it. You saw chapter seven.", []),
  ],
};

const viralDance: EventDef = {
  key: "wild_viral_dance",
  rarity: "legendary",
  category: "life",
  importance: "major",
  trigger: "random",
  weight: 0.12,
  once: true,
  expiresIn: 2,
  when: (s) => s.save.day > 20,
  title: () => "You have two million views",
  body: () => "Someone filmed you dancing at The Lantern. Badly. With total commitment. It has two million views, a remix, and three brands in your messages offering money to \"do the move\" again.",
  defaultChoice: "pass",
  choices: [
    {
      key: "lean",
      label: "Lean all the way in",
      preview: () => ({ hours: 4, benefits: ["Brand money", "Creativity"], risks: ["Being recognised in lectures forever", "Worse mood"], certainty: "uncertain" }),
      resolve: (tx) => {
        hours(tx, 4);
        gainSkill(tx, "creativity", 12);
        gainSkill(tx, "business", 10);
        adjustStat(tx, "stress", 8);
        const deal = chance(tx.state, 0.5) ? 1_500_00 : 600_00;
        earn(tx, deal, "income", "Brand deal: the move");
        tx.state.character.flags.internetFamous = tx.state.save.day;
        addStory(tx, { category: "life", title: "Went viral for the worst dance in Larkhaven", body: `The move earned ${deal === 1_500_00 ? "$1,500" : "$600"} and cost you all anonymity.`, significance: 3 });
        return `You film the move for an energy drink, a phone case company and, inexplicably, a funeral home. ${deal === 1_500_00 ? "$1,500" : "$600"}. A lecturer does the move at the start of class. Your life is different now.`;
      },
    },
    pass("Lie low until it passes", "You wear a hat for two weeks. By the third week, a goat has gone viral instead and you are free.", ["Your anonymity"]),
  ],
};

const foundCash: EventDef = {
  key: "wild_found_cash",
  rarity: "common",
  category: "finance",
  importance: "minor",
  trigger: "random",
  weight: 0.6,
  cooldownDays: 120,
  expiresIn: 1,
  when: (s) => s.save.day > 5,
  title: () => "Money on the pavement",
  body: () => "A folded $50 note, sitting on the wet pavement outside the library. Nobody's around. A gull is also looking at it.",
  defaultChoice: "pass",
  choices: [
    {
      key: "keep",
      label: "Pocket it",
      preview: () => ({ benefits: ["$50"], risks: ["A small guilty feeling"], certainty: "certain" }),
      resolve: (tx) => {
        earn(tx, 50_00, "found", "Found on the pavement");
        return "You beat the gull to it. $50, a little damp. The gull will remember this.";
      },
    },
    {
      key: "handin",
      label: "Hand it in at the library desk",
      preview: () => ({ benefits: ["Better mood", "Good karma"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        adjustStat(tx, "wellbeing", 4);
        if (chance(tx.state, 0.3)) {
          earn(tx, 50_00, "found", "Unclaimed money returned to finder");
          return "Nobody claims it in a month, and the librarian hands it back to you with a smile. Karma pays exactly face value.";
        }
        return "The librarian writes your name in a ledger with great ceremony. You feel like a better person all afternoon.";
      },
    },
    pass("Leave it for the gull", "The gull takes it. You'll never know what it bought.", []),
  ],
};

// ── Follow-ups: wild moments that come back weeks later ─────────────────────

const since = (s: GameState, flag: string, days: number) => {
  const v = s.character.flags[flag];
  return typeof v === "number" && s.save.day - v >= days;
};

const compilerReturns: EventDef = {
  key: "wild_compiler_owner",
  rarity: "rare",
  category: "life",
  importance: "minor",
  trigger: "condition",
  once: true,
  expiresIn: 2,
  when: (s) => since(s, "fosteredDog", 18),
  title: () => "Someone recognises Compiler",
  body: () => "A girl of about nine stops dead on the Quad and screams \"BISCUIT!\" Compiler goes completely feral with joy. Her dad looks apologetic. They've been searching for a month.",
  defaultChoice: "pass",
  choices: [
    {
      key: "return",
      label: "Give Compiler back",
      preview: () => ({ benefits: ["A very happy family", "Better mood"], risks: ["Your floor will be devastated"], certainty: "certain" }),
      resolve: (tx) => {
        adjustStat(tx, "wellbeing", 6);
        earn(tx, 100_00, "gift", "Thank-you from Biscuit's family");
        tx.state.character.flags.fosteredDog = false;
        addStory(tx, { category: "life", title: "Compiler went home", body: "His real name was Biscuit. He still looks back every time he passes Wexler Hall.", significance: 2 });
        return "You hand over the lead. The dad presses $100 on you and promises to walk past Wexler every Saturday. Theo cries. You don't. Mostly.";
      },
    },
    {
      key: "visit",
      label: "Give him back, but ask to visit",
      preview: () => ({ benefits: ["Best of both", "Much better mood"], risks: [], certainty: "likely" }),
      resolve: (tx) => {
        adjustStat(tx, "wellbeing", 10);
        tx.state.character.flags.fosteredDog = false;
        tx.state.character.flags.dogVisits = true;
        addStory(tx, { category: "life", title: "Became Biscuit's favourite visitor", body: "Every Saturday, a nine-year-old, a dog with one ear up, and you.", significance: 2 });
        return "\"You can come every Saturday!\" says the girl, very seriously. Compiler (Biscuit) licks your entire face as a contract signature.";
      },
    },
    pass("Pretend you didn't hear", "You walk faster. Compiler looks back at the girl for a long time. You feel terrible all day.", []),
  ],
};

const scoutGig: EventDef = {
  key: "wild_scout_gig",
  rarity: "legendary",
  category: "career",
  importance: "major",
  trigger: "condition",
  once: true,
  expiresIn: 2,
  when: (s) => since(s, "scouted", 12),
  title: () => "The gig night is here",
  body: () => "The scout from the open mic has booked you for a proper show: a real venue, a real crowd, and (she mentions casually) a producer from a label in the second row.",
  defaultChoice: "pass",
  choices: [
    {
      key: "headline",
      label: "Give it everything",
      preview: (s) => ({ hours: 5, energy: 25, benefits: ["$300", "A shot at something huge"], risks: ["A very public flop"], certainty: odds(s, "creativity", 40) >= 0.55 ? "uncertain" : "long shot" }),
      resolve: (tx) => {
        hours(tx, 5);
        adjustStat(tx, "energy", -25);
        earn(tx, 300_00, "income", "Gig fee");
        gainSkill(tx, "creativity", 14);
        if (chance(tx.state, odds(tx.state, "creativity", 40) * 0.5)) {
          earn(tx, 1_200_00, "income", "Development deal advance");
          adjustStat(tx, "wellbeing", 15);
          addStory(tx, { category: "career", title: "Signed a development deal after one gig", body: "The producer in the second row found you at the bar. You still don't fully believe it.", significance: 3 });
          return "Encore. An actual encore. Afterwards the producer finds you at the bar with a contract and a pen. $1,200 advance, a session in the spring. Your hands won't stop shaking.";
        }
        adjustStat(tx, "wellbeing", 6);
        return "It goes well. Really well, actually: the room sings back the chorus. The producer leaves before the end. Not this time, but you were good, and you know it.";
      },
    },
    pass("Play it safe and cancel", "You cancel with a polite email. The scout never writes back.", []),
  ],
};

const fameFallout: EventDef = {
  key: "wild_fame_offer",
  rarity: "rare",
  category: "finance",
  importance: "minor",
  trigger: "condition",
  once: true,
  expiresIn: 3,
  when: (s) => since(s, "internetFamous", 14),
  title: () => "The move wants a sequel",
  body: () => "An agency in the city wants to sign \"the dancer\" for six months: sponsored posts, a meet-and-greet at a shopping centre, and a lot of money for someone who has a lab report due on Friday.",
  defaultChoice: "pass",
  choices: [
    {
      key: "sign",
      label: "Sign for six months",
      preview: () => ({ benefits: ["$2,500 up front", "Business"], risks: ["Much worse mood", "Your grades"], certainty: "certain" }),
      resolve: (tx) => {
        earn(tx, 2_500_00, "income", "Agency signing fee");
        gainSkill(tx, "business", 12);
        adjustStat(tx, "stress", 14);
        addStory(tx, { category: "finance", title: "Signed with an influencer agency", body: "Six months of doing the move for money. Your lecturers have opinions.", significance: 3 });
        return "$2,500 hits your account. By Thursday you've filmed the move in a car park, a bakery and, for reasons nobody explains, a dentist's chair.";
      },
    },
    pass("Retire the move forever", "You turn it down. Someone else does the move now. You feel free, and slightly jealous.", ["Your peace"]),
  ],
};

export const WILD_EVENTS: readonly EventDef[] = [scratchCard, pokerNight, radioQuiz, talentScout, mistakenIdentity, strayDog, regattaBet, inheritance, harbourToken, blackout, filmExtra, meteorShower, viralDance, foundCash, compilerReturns, scoutGig, fameFallout];
