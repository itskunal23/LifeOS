import { CLUBS, CLUB_BY_KEY } from "@/content/clubs";
import { DIRECTION_EVENTS } from "@/content/direction-events";
import { WILD_EVENTS } from "@/content/wild-events";
import { COURSE_BY_KEY, MAJORS } from "@/content/academics";
import { POSITION_BY_KEY, POSITIONS, TRACK_BY_KEY } from "@/content/careers";
import { ORG_BY_KEY } from "@/content/world";
import { acceptOffer, commitmentConflict, createEvent, engagementClient } from "@/game-engine/careers";
import { activeClubs, joinBlocked, joinClub } from "@/game-engine/clubs";
import { declareMajor } from "@/game-engine/education";
import type { ChoiceDef, EventDef } from "@/game-engine/event-types";
import { canAfford, earn, spend } from "@/game-engine/finance";
import { reached } from "@/game-engine/npcs";
import { adjustRelationship, meet, remember } from "@/game-engine/relationships";
import { chance, pick, roll } from "@/game-engine/rng";
import { gainSkill } from "@/game-engine/skills";
import {
  activeCareers,
  activeEnrollments,
  adjustStat,
  clamp,
  currentEducation,
  formatMoney,
  hasDegree,
  isStudent,
  npcById,
  npcByKey,
  relationshipFor,
  round1,
  skillLevel,
  type Tx,
} from "@/game-engine/state";
import { addStory, award } from "@/game-engine/story";
import { daysUntilBirthday, isWeekend, termAt, weekday } from "@/game-engine/time";
import type { GameEvent, GameState, Npc, SkillKey } from "@/game-engine/types";

// ── helpers ──────────────────────────────────────────────────────────────────

const npc = (s: GameState, key: string): Npc => {
  const n = npcByKey(s, key);
  if (!n) throw new Error(`NPC ${key} missing`);
  return n;
};
const closeness = (s: GameState, key: string) => {
  const n = npcByKey(s, key);
  return n ? (relationshipFor(s, n.id)?.closeness ?? 0) : 0;
};
const met = (s: GameState, key: string) => {
  const n = npcByKey(s, key);
  return !!n && relationshipFor(s, n.id)?.metDay != null;
};
const ctxNpc = (s: GameState, ev: GameEvent): Npc | undefined => (ev.context.npcId ? npcById(s, String(ev.context.npcId)) : undefined);

/** Probability of success for a skill check, shown to players only as a qualitative label. */
export function checkChance(s: GameState, skill: SkillKey, difficulty: number, bonus = 0): number {
  return clamp(0.5 + (skillLevel(s, skill) - difficulty) / 50 + bonus, 0.08, 0.94);
}
export function certainty(p: number): "likely" | "uncertain" | "long shot" {
  return p >= 0.7 ? "likely" : p >= 0.4 ? "uncertain" : "long shot";
}

function friendsWhoAreStudents(s: GameState, min = 20): Npc[] {
  return s.npcs.filter((n) => {
    const rel = relationshipFor(s, n.id);
    return rel?.metDay != null && rel.closeness >= min && n.flags.phase === "student";
  });
}

function closestFriend(s: GameState, min = 20): Npc | undefined {
  return s.npcs
    .map((n) => ({ n, rel: relationshipFor(s, n.id) }))
    .filter((x) => x.rel?.metDay != null && (x.rel?.closeness ?? 0) >= min && x.n.status === "active")
    .sort((a, b) => (b.rel?.closeness ?? 0) - (a.rel?.closeness ?? 0))[0]?.n;
}

function spendHours(tx: Tx, hours: number) {
  tx.state.save.hour = Math.min(24, tx.state.save.hour + hours);
}

// ── catalog ──────────────────────────────────────────────────────────────────

const orientation: EventDef = {
  key: "orientation",
  category: "life",
  importance: "major",
  trigger: "condition",
  once: true,
  expiresIn: 2,
  when: (s) => s.save.day <= 1,
  title: () => "The night before everything starts",
  body: () =>
    "Sunday night, the evening before your first lecture. Wexler Hall is chaos: parents carrying the last boxes, music from three rooms at once, and a flyer under your door for the welcome party at The Lantern. Theo is unpacking a suspicious number of cables. How do you spend your last free evening?",
  npcKey: () => "theo",
  defaultChoice: "readings",
  choices: [
    {
      key: "party",
      label: "Go to the welcome party",
      preview: () => ({ costCents: 15_00, energy: 20, benefits: ["Meet people outside your corridor", "Communication"], risks: ["You'll be tired on Monday"], certainty: "likely" }),
      resolve: (tx) => {
        spend(tx, 15_00, "social", "Welcome party at The Lantern");
        adjustStat(tx, "energy", -20);
        adjustStat(tx, "wellbeing", 6);
        gainSkill(tx, "communication", 18);
        meet(tx, npc(tx.state, "jonah"), "the_lantern");
        meet(tx, npc(tx.state, "kofi"), "the_lantern");
        adjustRelationship(tx, npc(tx.state, "jonah"), { closeness: 4 }, "Talked startups at the welcome party");
        adjustRelationship(tx, npc(tx.state, "kofi"), { closeness: 5 }, "Danced badly together at the welcome party");
        return "A third-year called Jonah pitched you an app before you'd finished your drink. A rower called Kofi talked you into a 6am taster session you may or may not attend. You get home at one, hoarse and happy. Monday is going to hurt.";
      },
    },
    {
      key: "campus_walk",
      label: "Explore campus with Theo",
      preview: () => ({ benefits: ["Get to know your roommate", "Find your way around"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        adjustRelationship(tx, npc(tx.state, "theo"), { closeness: 9, trust: 5 }, "Explored campus together on the first day");
        meet(tx, npc(tx.state, "sol"), "quad");
        adjustStat(tx, "wellbeing", 4);
        remember(tx, npc(tx.state, "theo"), "shared", `Got lost on campus with ${tx.state.character.firstName} on day one.`, 2);
        return "You and Theo get lost twice, find the good vending machine, and end up on the Quad where someone with a film camera is photographing the clock tower. Their name is Sol. Theo talks for both of you.";
      },
    },
    {
      key: "readings",
      label: "Get ahead on readings",
      preview: () => ({ energy: 10, benefits: ["A head start in every course"], risks: ["Miss the first night everyone's meeting"], certainty: "certain" }),
      resolve: (tx) => {
        adjustStat(tx, "energy", -10);
        for (const e of activeEnrollments(tx.state)) e.mastery = round1(e.mastery + 3);
        gainSkill(tx, "analysis", 10);
        return "You read the first chapter of everything. Through the wall you can hear the whole corridor heading out. Tomorrow you'll know what the lecturers are talking about.";
      },
    },
  ],
};

const clubFairChoices: ChoiceDef[] = [
  ...CLUBS.map(
    (club): ChoiceDef => ({
      key: club.key,
      label: `Sign up: ${club.name}`,
      unavailable: (s) => joinBlocked(s, club),
      preview: () => ({
        costCents: club.duesCents,
        hours: 1,
        benefits: [club.tagline, `Weekly meeting, ${club.skills.join(", ")}`],
        risks: ["A weekly time commitment"],
        certainty: "certain",
      }),
      resolve: (tx) => {
        spendHours(tx, 1);
        joinClub(tx, club);
        return `You put your name on the ${club.name} sheet. ${club.description}`;
      },
    }),
  ),
  {
    key: "browse",
    label: "Just browse",
    preview: () => ({ hours: 1, benefits: ["Meet people with no commitment"], risks: [], certainty: "certain" }),
    resolve: (tx) => {
      spendHours(tx, 1);
      meet(tx, npc(tx.state, "ada"), "quad");
      adjustRelationship(tx, npc(tx.state, "ada"), { closeness: 3 }, "Talked about robots at the club fair");
      return "You collect four flyers and a free tote bag. At the robotics table, a girl called Ada explains their competition robot without once looking up from its wiring. You can join clubs any time from Explore.";
    },
  },
];

const clubFair: EventDef = {
  key: "club_fair",
  category: "social",
  importance: "minor",
  trigger: "condition",
  once: true,
  expiresIn: 3,
  when: (s) => s.save.day >= 2 && s.save.day <= 8 && isStudent(s) && s.save.hour <= 14,
  title: () => "Forty tables and a brass band",
  body: () => "Forty tables, a brass band nobody asked for and a lot of people with clipboards. Clubs meet once a week; you can manage up to three alongside your courses.",
  defaultChoice: "browse",
  choices: clubFairChoices,
};

const floorMeeting: EventDef = {
  key: "floor_meeting",
  category: "social",
  importance: "minor",
  trigger: "condition",
  once: true,
  expiresIn: 2,
  when: (s) => s.save.day >= 4 && s.save.day <= 12 && weekday(s.save.day) === 6,
  title: () => "Nadia's mandatory floor meeting",
  body: () => "Your RA, Nadia, has called everyone on the fourth floor together. There are snacks, a rota for the kitchen and a vague threat about the fire alarm.",
  npcKey: () => "nadia",
  defaultChoice: "skip",
  choices: [
    {
      key: "go",
      label: "Go, and stay to help clean up",
      preview: () => ({ hours: 1.5, benefits: ["Meet your RA properly", "Your neighbours"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 1.5);
        meet(tx, npc(tx.state, "nadia"), "fenwick_hall");
        adjustRelationship(tx, npc(tx.state, "nadia"), { closeness: 8, trust: 6 }, "Stayed to help after the floor meeting");
        adjustRelationship(tx, npc(tx.state, "maren"), { closeness: 4 }, "Sat together at the floor meeting");
        return "You stack chairs while Nadia tells you which washing machine eats socks. Maren from next door corrects the kitchen rota for accuracy. It feels, briefly, like a home.";
      },
    },
    {
      key: "skip",
      label: "Skip it",
      preview: () => ({ benefits: ["Keep your evening"], risks: ["Miss a chance to know your floor"], certainty: "certain" }),
      resolve: () => "You hear the laughter through the door and stay in your room.",
    },
  ],
};

const roommateFriction: EventDef = {
  key: "roommate_friction",
  category: "social",
  importance: "minor",
  trigger: "condition",
  once: true,
  expiresIn: 3,
  when: (s) => s.save.day >= 17 && s.save.day <= 45 && met(s, "theo"),
  title: () => "3am keyboards",
  body: () => "For the fourth night this week, Theo is coding at 3am: mechanical keyboard, energy drink, muttering at a frog sprite. You have a 9am lecture.",
  npcKey: () => "theo",
  defaultChoice: "slide",
  choices: [
    {
      key: "talk",
      label: "Talk to him about it",
      preview: (s) => {
        const p = checkChance(s, "communication", 18, 0.1);
        return { hours: 0.5, benefits: ["Sort it out properly", "Trust"], risks: ["Could get awkward"], certainty: certainty(p) };
      },
      resolve: (tx) => {
        spendHours(tx, 0.5);
        const theo = npc(tx.state, "theo");
        const ok = roll(tx.state) < checkChance(tx.state, "communication", 18, 0.1);
        gainSkill(tx, "communication", 10);
        if (ok) {
          adjustRelationship(tx, theo, { closeness: 6, trust: 9 }, "Talked honestly about the late-night coding");
          adjustStat(tx, "stress", -4);
          tx.state.character.flags.theoQuietHours = true;
          remember(tx, theo, "conflict_resolved", `${tx.state.character.firstName} asked nicely about the 3am typing. Fair.`, 3);
          return "\"Oh no. I'm the worst. Headphones and the quiet keyboard after midnight. Deal?\" Deal. He buys you a coffee the next morning as an apology.";
        }
        adjustRelationship(tx, theo, { closeness: -2, trust: 3 }, "An awkward conversation about noise");
        return "It comes out sharper than you meant. Theo goes quiet, then agrees, then goes quiet again. It's better, mostly, but things are stiff for a day or two.";
      },
    },
    {
      key: "slide",
      label: "Let it slide",
      preview: () => ({ benefits: ["Avoid a confrontation"], risks: ["Tired mornings", "Worse mood"], certainty: "certain" }),
      resolve: (tx) => {
        adjustStat(tx, "stress", 6);
        adjustStat(tx, "energy", -8);
        return "You buy earplugs. They don't block out the keyboard.";
      },
    },
    {
      key: "note",
      label: "Leave a pointed note on his desk",
      preview: () => ({ benefits: ["Make your point"], risks: ["Hurt feelings"], certainty: "certain" }),
      resolve: (tx) => {
        const theo = npc(tx.state, "theo");
        adjustRelationship(tx, theo, { closeness: -8, trust: -6 }, "Left a passive-aggressive note about noise");
        tx.state.character.flags.theoQuietHours = true;
        return "The typing stops. So does the small talk. The note is still on his desk a week later, folded very small.";
      },
    },
  ],
};

const midterms: EventDef = {
  key: "midterms",
  category: "academic",
  importance: "minor",
  trigger: "condition",
  cooldownDays: 60,
  expiresIn: 2,
  when: (s) => {
    const t = termAt(s.save.day);
    return isStudent(s) && t.phase === "classes" && t.week === 6 && activeEnrollments(s).length > 0;
  },
  title: () => "Someone wrote WHY on the whiteboard",
  body: () => "Every course has decided this is the week. The library is full by 8am and someone has written 'WHY' on the whiteboard outside Halverson 2.",
  defaultChoice: "steady",
  choices: [
    {
      key: "all_nighter",
      label: "Pull an all-nighter",
      preview: () => ({ hours: 6, energy: 40, benefits: ["Big boost to understanding in every course"], risks: ["Exhaustion", "Worse mood", "You might crash"], certainty: "uncertain" }),
      resolve: (tx) => {
        spendHours(tx, 6);
        adjustStat(tx, "energy", -40);
        adjustStat(tx, "stress", 14);
        for (const e of activeEnrollments(tx.state)) e.mastery = round1(clamp(e.mastery + 6, 0, 100));
        gainSkill(tx, "analysis", 14);
        if (chance(tx.state, 0.3)) {
          adjustStat(tx, "wellbeing", -10);
          return "You get through every past paper, then fall asleep on the bus and miss your stop by four. The material stuck, though.";
        }
        return "Coffee, flashcards, sunrise. You walk into your midterms wired but ready.";
      },
    },
    {
      key: "group",
      label: "Organise a study group",
      unavailable: (s) => (friendsWhoAreStudents(s).length ? null : "You need a friend who's a student to study with."),
      preview: (s) => ({ hours: 4, energy: 15, benefits: ["Understanding in every course", `Time with ${friendsWhoAreStudents(s)[0]?.firstName ?? "friends"}`], risks: [], certainty: "likely" }),
      resolve: (tx) => {
        spendHours(tx, 4);
        adjustStat(tx, "energy", -15);
        const friends = friendsWhoAreStudents(tx.state).slice(0, 2);
        for (const f of friends) adjustRelationship(tx, f, { closeness: 4, trust: 2 }, "Survived midterms in a study group");
        for (const e of activeEnrollments(tx.state)) e.mastery = round1(clamp(e.mastery + 4, 0, 100));
        gainSkill(tx, "communication", 8);
        return `Four hours in a library group room with ${friends.map((f) => f.firstName).join(" and ")}. Explaining things out loud turns out to be the fastest way to learn them.`;
      },
    },
    {
      key: "steady",
      label: "Stick to your routine",
      preview: () => ({ hours: 2, benefits: ["Stay rested", "Better mood"], risks: ["Smaller boost"], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 2);
        adjustStat(tx, "stress", -4);
        for (const e of activeEnrollments(tx.state)) e.mastery = round1(clamp(e.mastery + 2, 0, 100));
        return "You review for two hours, eat dinner, sleep eight hours. Unfashionable, effective.";
      },
    },
  ],
};

const theoStruggling: EventDef = {
  key: "theo_struggling",
  category: "social",
  importance: "major",
  trigger: "condition",
  once: true,
  expiresIn: 5,
  when: (s) => reached(npcByKey(s, "theo"), "struggling") && met(s, "theo") && closeness(s, "theo") >= 15,
  title: () => "Theo's slipping",
  body: () =>
    "Theo's been skipping lectures. You find a failed Data Structures quiz under a pizza box. When you ask, he laughs it off, then admits his mum keeps asking about grades and he's stopped answering her calls.",
  npcKey: () => "theo",
  defaultChoice: "space",
  choices: [
    {
      key: "help",
      label: "Study with him, every week",
      preview: () => ({ hours: 3, energy: 12, benefits: ["Theo's trust", "Changes how his year goes", "Programming"], risks: ["A real time commitment"], certainty: "certain" }),
      resolve: (tx) => {
        const theo = npc(tx.state, "theo");
        spendHours(tx, 3);
        adjustStat(tx, "energy", -12);
        adjustRelationship(tx, theo, { closeness: 12, trust: 12 }, "Helped Theo when he was struggling");
        relationshipFor(tx.state, theo.id)!.flags.helped_theo = true;
        gainSkill(tx, "programming", 20);
        remember(tx, theo, "support", `${tx.state.character.firstName} sat with him every week when he was failing. He won't forget it.`, 5);
        addStory(tx, { category: "relationships", title: "Helped Theo through a bad term", body: "Weekly study sessions, pizza, and no lectures about lectures.", significance: 2, npcId: theo.id });
        return "You set up a Tuesday-night routine: problem sets first, game design talk after. The first week he's sullen. By the third he's explaining trees to you.";
      },
    },
    {
      key: "ada",
      label: "Introduce him to Ada",
      unavailable: (s) => (met(s, "ada") ? null : "You'd need to know Ada first."),
      preview: () => ({ hours: 1, benefits: ["Connect two friends", "A tutor who's better than you"], risks: ["They might clash"], certainty: "uncertain" }),
      resolve: (tx) => {
        spendHours(tx, 1);
        const theo = npc(tx.state, "theo");
        const ada = npc(tx.state, "ada");
        adjustRelationship(tx, theo, { closeness: 6, trust: 5 }, "Found Theo a tutor");
        adjustRelationship(tx, ada, { closeness: 3, trust: 3 }, "Trusted Ada to help a friend");
        relationshipFor(tx.state, theo.id)!.flags.helped_theo = true;
        return "Ada looks at Theo's code for ninety seconds and says, \"This is bad, but the idea is good.\" Theo has never been happier to be insulted.";
      },
    },
    {
      key: "space",
      label: "Give him space",
      preview: () => ({ benefits: ["Keep your own schedule"], risks: ["He may feel alone in it"], certainty: "certain" }),
      resolve: (tx) => {
        adjustRelationship(tx, npc(tx.state, "theo"), { closeness: -4 }, "Didn't step in when Theo was struggling");
        return "You tell him he'll figure it out. He says yeah. The room is quieter for a while.";
      },
    },
  ],
};

const marenBurnout: EventDef = {
  key: "maren_burnout",
  category: "social",
  importance: "major",
  trigger: "condition",
  once: true,
  expiresIn: 3,
  when: (s) => reached(npcByKey(s, "maren"), "burnout") && met(s, "maren") && closeness(s, "maren") >= 20,
  title: () => "Maren isn't okay",
  body: () => "Maren texts at 11pm: \"Are you free? I don't really want to be alone right now.\" Maren doesn't text at 11pm. Maren doesn't text, usually.",
  npcKey: () => "maren",
  defaultChoice: "message",
  choices: [
    {
      key: "go",
      label: "Go to her",
      preview: () => ({ hours: 3, energy: 10, benefits: ["Be there when it matters"], risks: ["A late night"], certainty: "certain" }),
      resolve: (tx) => {
        const maren = npc(tx.state, "maren");
        spendHours(tx, 3);
        adjustStat(tx, "energy", -10);
        adjustRelationship(tx, maren, { closeness: 14, trust: 15 }, "Showed up for Maren on her worst night");
        remember(tx, maren, "support", `${tx.state.character.firstName} came at midnight and didn't ask her to explain.`, 5);
        addStory(tx, { category: "relationships", title: "Sat with Maren on a bad night", body: "Tea, a blanket, and her colour-coded plan in the bin. She laughed, eventually.", significance: 2, npcId: maren.id });
        return "She's sitting on her floor surrounded by flashcards. You make tea. She talks for two hours about whether she even wants to be a doctor. You don't fix it. You don't have to.";
      },
    },
    {
      key: "message",
      label: "Send something kind",
      preview: () => ({ hours: 0.25, benefits: ["Let her know you care"], risks: ["It might not feel like enough"], certainty: "certain" }),
      resolve: (tx) => {
        adjustRelationship(tx, npc(tx.state, "maren"), { closeness: 3 }, "Sent a kind message on a hard night");
        return "You write something careful. She replies \"thanks\" with a full stop. It's hard to know how it landed.";
      },
    },
    {
      key: "busy",
      label: "You're underwater too",
      preview: () => ({ benefits: ["Protect your own night"], risks: ["She reached out and you didn't come"], certainty: "certain" }),
      resolve: (tx) => {
        adjustRelationship(tx, npc(tx.state, "maren"), { closeness: -6, trust: -8 }, "Didn't come when Maren asked for help");
        return "You tell her you can't tonight. She says it's fine. It is not entirely fine.";
      },
    },
  ],
};

const jonahOffer: EventDef = {
  key: "jonah_offer",
  category: "career",
  importance: "major",
  trigger: "condition",
  once: true,
  expiresIn: 7,
  when: (s) => s.save.day >= 120 && reached(npcByKey(s, "jonah"), "lendle_launch") && met(s, "jonah") && closeness(s, "jonah") >= 22 && isStudent(s),
  title: () => "Jonah wants you in",
  body: () =>
    "Jonah corners you after Founders' Guild. \"Listen. Lendle has users, and I need someone who actually finishes things. Join me. Part-time, equity, glory. Or if you can't commit, back us. Five hundred dollars. I'll pay you back three times over.\"",
  npcKey: () => "jonah",
  defaultChoice: "decline",
  choices: [
    {
      key: "cofound",
      label: "Join Lendle part-time",
      preview: () => ({ hours: 2, benefits: ["Business and leadership every week", "A real stake in Lendle"], risks: ["Weekly stress", "Startups fail more often than not"], certainty: "uncertain" }),
      resolve: (tx) => {
        const jonah = npc(tx.state, "jonah");
        spendHours(tx, 2);
        tx.state.character.flags.lendleRole = "cofounder";
        relationshipFor(tx.state, jonah.id)!.flags.backed_jonah = true;
        adjustRelationship(tx, jonah, { closeness: 10, trust: 10 }, "Joined Lendle as a part-time co-founder");
        addStory(tx, { category: "career", title: "Joined Lendle as a part-time co-founder", body: "Jonah's textbook-swap startup. Equity, no salary, a lot of Slack messages.", significance: 2, npcId: jonah.id });
        return "Jonah hugs you, then immediately adds you to eleven group chats. You're in.";
      },
    },
    {
      key: "invest",
      label: "Invest $500",
      unavailable: (s) => (canAfford({ state: s }, 500_00, false) ? null : "You don't have $500 in your account."),
      preview: () => ({ costCents: 500_00, benefits: ["Possible 3× return if Lendle raises money"], risks: ["You could lose all of it"], certainty: "long shot" }),
      resolve: (tx) => {
        const jonah = npc(tx.state, "jonah");
        spend(tx, 500_00, "investment", "Investment in Lendle", false);
        tx.state.character.flags.lendleInvestment = 500_00;
        relationshipFor(tx.state, jonah.id)!.flags.backed_jonah = true;
        adjustRelationship(tx, jonah, { closeness: 6, trust: 8 }, "Invested in Lendle");
        return "You transfer the money with a slightly shaking thumb. Jonah prints you a certificate on the Foundry Nine printer. It's crooked.";
      },
    },
    {
      key: "decline",
      label: "Wish him luck",
      preview: () => ({ benefits: ["Keep your focus and your money"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        adjustRelationship(tx, npc(tx.state, "jonah"), { closeness: -1 }, "Turned down Lendle");
        return "\"Totally get it. The offer stands. Sort of. Not really. Love you.\"";
      },
    },
  ],
};

const careerFair: EventDef = {
  key: "career_fair",
  category: "career",
  importance: "minor",
  trigger: "condition",
  cooldownDays: 300,
  expiresIn: 4,
  when: (s) => {
    const t = termAt(s.save.day);
    return isStudent(s) && t.season === "spring" && t.week === 0 && (currentEducation(s)?.termsCompleted ?? 0) >= 1;
  },
  title: () => "The Lumen queue goes out the door",
  body: () => "Internship season opens with the career fair in the student union. Recruiters, free pens, and a queue for the Lumen Systems stand that goes out of the door.",
  defaultChoice: "skip",
  choices: [
    {
      key: "lumen",
      label: "Queue for Lumen Systems",
      preview: () => ({ hours: 2, benefits: ["Meet Lumen's engineering manager"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 2);
        const hana = npc(tx.state, "hana");
        meet(tx, hana, "quad");
        adjustRelationship(tx, hana, { closeness: 8, trust: 4 }, "Asked good questions at the career fair");
        gainSkill(tx, "communication", 8);
        return "Forty minutes in the queue, four minutes with Hana Sato. She asks what you've built. She writes your name on her own notepad, not the sign-up sheet.";
      },
    },
    {
      key: "harrow",
      label: "Talk to Harrow & Vale",
      preview: () => ({ hours: 2, benefits: ["Meet a consulting engagement manager"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 2);
        const v = npc(tx.state, "vivian");
        meet(tx, v, "quad");
        adjustRelationship(tx, v, { closeness: 7, trust: 4 }, "Held your own in a mini case at the career fair");
        gainSkill(tx, "analysis", 8);
        return "Vivian Okoro gives you a two-minute case on the spot: why are ferry tickets losing money? You get halfway. \"Not bad. Come back with the other half.\"";
      },
    },
    {
      key: "fernbank",
      label: "Visit the Fernbank Labs table",
      preview: () => ({ hours: 2, benefits: ["Meet a founder"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 2);
        const d = npc(tx.state, "desmond");
        meet(tx, d, "quad");
        adjustRelationship(tx, d, { closeness: 9, trust: 5 }, "Talked soil sensors at the career fair");
        gainSkill(tx, "business", 8);
        return "Desmond shows you a soil sensor, then a spreadsheet, then a photo of a cow named Margaret. You leave with a sticker and a strangely clear idea of startup life.";
      },
    },
    {
      key: "cv",
      label: "Get your CV reviewed",
      preview: () => ({ hours: 1.5, benefits: ["A stronger application for two months"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 1.5);
        const g = npc(tx.state, "grace");
        meet(tx, g, "quad");
        adjustRelationship(tx, g, { closeness: 6, trust: 4 }, "Took CV advice seriously");
        tx.state.character.flags.cvReviewedDay = tx.state.save.day;
        return "Grace deletes your objective statement, moves your best project to the top, and cuts it to one page. \"Now it says something.\"";
      },
    },
    {
      key: "skip",
      label: "Skip it this year",
      preview: () => ({ benefits: ["Keep your afternoon"], risks: [], certainty: "certain" }),
      resolve: () => "You walk past the queue. There'll be other fairs.",
    },
  ],
};

const declareMajorEvent: EventDef = {
  key: "declare_major",
  category: "academic",
  importance: "major",
  trigger: "condition",
  cooldownDays: 30,
  expiresIn: null,
  when: (s) => {
    const e = currentEducation(s);
    return !!e && !e.majorKey && e.termsCompleted >= 2;
  },
  title: () => "The registrar wants an answer",
  body: () => "The registrar's email is polite but firm: second-years need a declared major. It shapes which courses you need, not who you're allowed to become. You can change it later, at the cost of extra courses.",
  choices: MAJORS.map(
    (m): ChoiceDef => ({
      key: m.key,
      label: m.name,
      preview: () => ({ benefits: [m.description, m.careerHint], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        declareMajor(tx, m.key);
        return `You're officially a ${m.name} major. ${m.careerHint}`;
      },
    }),
  ),
};

function interviewPerf(s: GameState, ev: GameEvent, prep: number): number {
  const pos = POSITION_BY_KEY[String(ev.context.positionKey)];
  const skills = Object.keys(pos?.scoring ?? {}) as SkillKey[];
  const avg = skills.length ? skills.reduce((a, k) => a + skillLevel(s, k), 0) / skills.length : 40;
  return clamp(avg * 0.6 + skillLevel(s, "communication") * 0.25 + prep + s.character.traits.resilience * 0.1, 0, 100);
}

function recordInterview(tx: Tx, ev: GameEvent, perf: number) {
  const app = tx.state.applications.find((a) => a.id === ev.context.applicationId);
  if (!app) return;
  app.note = `interviewed:${Math.round(perf)}`;
  app.nextStepDay = tx.state.save.day + 3;
}

const interview: EventDef = {
  key: "interview",
  category: "career",
  importance: "major",
  trigger: "manual",
  expiresIn: 5,
  title: (s, ev) => {
    const pos = POSITION_BY_KEY[String(ev.context.positionKey)];
    return `Interview: ${pos?.title} at ${ORG_BY_KEY[pos?.orgKey ?? ""]?.name}`;
  },
  body: (s, ev) => {
    const pos = POSITION_BY_KEY[String(ev.context.positionKey)];
    const track = TRACK_BY_KEY[pos?.trackKey ?? ""];
    const style = track?.mechanic === "engagement" ? "a case interview: a real client problem, solved out loud" : track?.mechanic === "sprint" ? "a technical interview: a problem to solve live, then questions about something you've built" : track?.mechanic === "portfolio" ? "a portfolio review: walk them through your best work, then a quick brief to sketch on the spot" : "a conversation about why you want the role";
    const app = s.applications.find((a) => a.id === ev.context.applicationId);
    return `${ORG_BY_KEY[pos?.orgKey ?? ""]?.name} has invited you to ${style}. ${app?.note ?? ""} How you prepare is up to you.`;
  },
  npcKey: (s, ev) => POSITION_BY_KEY[String(ev.context.positionKey)]?.managerNpcKey ?? null,
  defaultChoice: "wing",
  choices: [
    {
      key: "prepare",
      label: "Prepare properly",
      preview: () => ({ hours: 4, energy: 15, benefits: ["The strongest interview you can give"], risks: ["An evening gone"], certainty: "likely" }),
      resolve: (tx, ev) => {
        spendHours(tx, 4);
        adjustStat(tx, "energy", -15);
        const pos = POSITION_BY_KEY[String(ev.context.positionKey)];
        for (const k of Object.keys(pos?.scoring ?? {})) gainSkill(tx, k as SkillKey, 8);
        const perf = interviewPerf(tx.state, ev, 22);
        recordInterview(tx, ev, perf);
        return perf >= 60 ? "You walk in with notes you don't need. It goes well, and you can feel it." : "You prepared, but one question caught you flat. You recovered. Mostly.";
      },
    },
    {
      key: "mock",
      label: "Do a mock interview with a friend",
      unavailable: (s) => (closestFriend(s, 30) ? null : "You need a friend you're reasonably close to."),
      preview: (s) => ({ hours: 2, energy: 8, benefits: ["Good preparation", `Time with ${closestFriend(s, 30)?.firstName ?? "a friend"}`], risks: [], certainty: "likely" }),
      resolve: (tx, ev) => {
        spendHours(tx, 2);
        adjustStat(tx, "energy", -8);
        const friend = closestFriend(tx.state, 30)!;
        adjustRelationship(tx, friend, { closeness: 4, trust: 4 }, "Helped you prepare for an interview");
        gainSkill(tx, "communication", 10);
        const perf = interviewPerf(tx.state, ev, 15);
        recordInterview(tx, ev, perf);
        return `${friend.firstName} plays a merciless interviewer, then buys you a drink. The real thing feels easier.`;
      },
    },
    {
      key: "wing",
      label: "Go in as you are",
      preview: () => ({ benefits: ["No time spent"], risks: ["Less polished"], certainty: "uncertain" }),
      resolve: (tx, ev) => {
        const perf = interviewPerf(tx.state, ev, (roll(tx.state) - 0.5) * 20);
        recordInterview(tx, ev, perf);
        return perf >= 55 ? "You keep it natural. It works better than expected." : "You talk too fast and forget your best example until you're on the bus home.";
      },
    },
  ],
};

function offerBody(s: GameState, ev: GameEvent, intro: string): string {
  const pos = POSITION_BY_KEY[String(ev.context.positionKey)];
  if (!pos) return intro;
  const pay = pos.kind === "full_time" ? `${formatMoney(pos.payCents)} a year` : pos.kind === "internship" ? `${formatMoney(pos.payCents)} a week` : `${formatMoney(pos.payCents)} an hour`;
  const when = pos.kind === "internship" ? "Starts in May for twelve weeks." : pos.kind === "full_time" ? (hasDegree(s) ? "Starts in two weeks." : "Starts after graduation.") : "Starts right away.";
  return `${intro} ${pos.title} at ${ORG_BY_KEY[pos.orgKey]?.name}, ${pay}. ${when}`;
}

function offerChoices(): ChoiceDef[] {
  return [
    {
      key: "accept",
      label: "Accept the offer",
      unavailable: (s, ev) => {
        const pos = POSITION_BY_KEY[String(ev.context.positionKey)];
        if (!pos) return "This offer is no longer valid.";
        if (pos.kind === "part_time" && activeCareers(s).some((c) => c.kind === "full_time")) return "You can't take a part-time job alongside a full-time one.";
        return commitmentConflict(s, pos);
      },
      preview: (s, ev) => {
        const pos = POSITION_BY_KEY[String(ev.context.positionKey)];
        const changing = pos?.kind === "full_time" && activeCareers(s).some((c) => c.kind === "full_time");
        return {
          benefits: [pos?.kind === "part_time" ? "Steady income" : "A step forward in your career"],
          risks: [changing ? "You'll leave your current job when this one starts" : pos?.kind === "part_time" ? "Hours that compete with study" : "Withdraws your other offers of the same kind"],
          certainty: "certain",
        };
      },
      resolve: (tx, ev) => {
        const app = tx.state.applications.find((a) => a.id === ev.context.applicationId);
        if (!app) return "The offer is no longer available.";
        acceptOffer(tx, app);
        return "You sign. Someone in an office across town ticks a box, and your life tilts a few degrees.";
      },
    },
    {
      key: "decline",
      label: "Decline",
      preview: () => ({ benefits: ["Keep your options open"], risks: ["This offer won't come back"], certainty: "certain" }),
      resolve: (tx, ev) => {
        const app = tx.state.applications.find((a) => a.id === ev.context.applicationId);
        if (app) app.status = "declined";
        return "You write a polite email. They write a polite one back.";
      },
    },
  ];
}

const jobOffer: EventDef = {
  key: "job_offer",
  category: "career",
  importance: "major",
  trigger: "manual",
  expiresIn: 9,
  title: (s, ev) => `Offer from ${ORG_BY_KEY[POSITION_BY_KEY[String(ev.context.positionKey)]?.orgKey ?? ""]?.name}`,
  body: (s, ev) => offerBody(s, ev, "Good news, in a calm corporate font:"),
  npcKey: (s, ev) => POSITION_BY_KEY[String(ev.context.positionKey)]?.managerNpcKey ?? null,
  defaultChoice: "decline",
  choices: offerChoices(),
};

const returnOffer: EventDef = {
  key: "return_offer",
  category: "career",
  importance: "life",
  trigger: "manual",
  expiresIn: 28,
  title: (s, ev) => `A return offer from ${ORG_BY_KEY[POSITION_BY_KEY[String(ev.context.positionKey)]?.orgKey ?? ""]?.name}`,
  body: (s, ev) => offerBody(s, ev, "Your manager calls on your last afternoon: they want you back, full-time."),
  npcKey: (s, ev) => POSITION_BY_KEY[String(ev.context.positionKey)]?.managerNpcKey ?? null,
  defaultChoice: "decline",
  choices: offerChoices(),
};

const sprintPlanning: EventDef = {
  key: "sprint_planning",
  category: "career",
  importance: "minor",
  trigger: "manual",
  expiresIn: 2,
  title: () => "How much are you signing up for?",
  body: () => "New sprint, new board. How much work do you put your name against for the next two weeks? Hitting a stretch commitment impresses people. Missing one does the opposite.",
  defaultChoice: "standard",
  choices: [
    { key: "light", label: "Light (8 points)", preview: () => ({ benefits: ["Easy to hit"], risks: ["Smaller credit"], certainty: "likely" }), resolve: (tx, ev) => setCommit(tx, ev, 8) },
    { key: "standard", label: "Standard (12 points)", preview: () => ({ benefits: ["Solid credit if you hit it"], risks: [], certainty: "uncertain" }), resolve: (tx, ev) => setCommit(tx, ev, 12) },
    { key: "stretch", label: "Stretch (16 points)", preview: () => ({ benefits: ["Big credit if you hit it"], risks: ["A visible miss if you don't"], certainty: "long shot" }), resolve: (tx, ev) => setCommit(tx, ev, 16) },
  ],
};

function setCommit(tx: Tx, ev: GameEvent, points: number): string {
  const c = tx.state.careers.find((x) => x.id === ev.context.careerId);
  if (c) c.metrics.sprintCommit = points;
  return `You commit to ${points} points. Shipping features moves sprint work fastest.`;
}

const graduation: EventDef = {
  key: "graduation",
  category: "life",
  importance: "life",
  trigger: "manual",
  expiresIn: 3,
  title: () => "Your name, read out loud",
  body: () => "Gowns that don't fit, a speech you'll forget and remember at the same time, and four years compressed into a walk across a stage.",
  defaultChoice: "quiet",
  choices: [
    {
      key: "friends",
      label: "Celebrate with friends",
      preview: () => ({ hours: 5, costCents: 60_00, benefits: ["A night to remember with your people"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 5);
        spend(tx, 60_00, "social", "Graduation night out");
        adjustStat(tx, "wellbeing", 15);
        const friends = tx.state.npcs.filter((n) => (relationshipFor(tx.state, n.id)?.closeness ?? 0) >= 35);
        for (const f of friends) {
          adjustRelationship(tx, f, { closeness: 5, trust: 3 }, "Celebrated graduation together");
          remember(tx, f, "shared", `Celebrated graduation with ${tx.state.character.firstName}.`, 3);
        }
        return friends.length ? `You end up at The Lantern with ${friends.map((f) => f.firstName).join(", ")}. Someone cries. It might be you.` : "You celebrate with whoever's around. It's a good night anyway.";
      },
    },
    {
      key: "quiet",
      label: "A quiet dinner, then sleep",
      preview: () => ({ hours: 2, benefits: ["Rest"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 2);
        adjustStat(tx, "wellbeing", 8);
        adjustStat(tx, "stress", -10);
        return "A plate of noodles, your diploma on the table, an early night. It feels exactly right.";
      },
    },
  ],
};

const housing: EventDef = {
  key: "housing",
  category: "life",
  importance: "life",
  trigger: "manual",
  expiresIn: 7,
  title: () => "Two weeks to clear your room",
  body: () => "Graduates have two weeks to clear their rooms. Larkhaven rents are what they are. Where are you going to live?",
  defaultChoice: "studio",
  choices: [
    {
      key: "share",
      label: "Share a flat with a friend",
      unavailable: (s) => (closestFriend(s, 45) ? null : "You'd need a close enough friend to share with."),
      preview: (s) => ({ benefits: [`Live with ${closestFriend(s, 45)?.firstName ?? "a friend"}`, "Rent $850/month"], risks: ["Shared kitchen, shared everything"], certainty: "certain" }),
      resolve: (tx) => {
        const friend = closestFriend(tx.state, 45)!;
        moveHome(tx, 850_00);
        const rel = relationshipFor(tx.state, friend.id)!;
        if (!rel.roles.includes("flatmate")) rel.roles.push("flatmate");
        adjustRelationship(tx, friend, { closeness: 6, trust: 5 }, "Moved in together after graduation");
        addStory(tx, { category: "life", title: `Moved in with ${friend.firstName}`, body: "A flat above a laundrette on Calloway Street.", significance: 2, npcId: friend.id });
        return `You and ${friend.firstName} sign a lease on a two-bedroom above a laundrette on Calloway Street. The landlord calls you both "the kids".`;
      },
    },
    {
      key: "studio",
      label: "A studio of your own",
      preview: () => ({ benefits: ["Your own space", "Rent $1,350/month"], risks: ["Expensive", "Quieter evenings"], certainty: "certain" }),
      resolve: (tx) => {
        moveHome(tx, 1_350_00);
        addStory(tx, { category: "life", title: "Moved into your own place", body: "A studio on Calloway Street. All yours.", significance: 2 });
        return "One room, one window, one crane. All yours.";
      },
    },
    {
      key: "shared_house",
      label: "A cheap room in a shared house",
      preview: () => ({ benefits: ["Rent $620/month"], risks: ["Strangers' dishes", "Mood"], certainty: "certain" }),
      resolve: (tx) => {
        moveHome(tx, 620_00);
        adjustStat(tx, "wellbeing", -5);
        addStory(tx, { category: "life", title: "Moved into a shared house", body: "Five housemates, one bathroom, a very good savings rate.", significance: 1 });
        return "Five housemates, a rota nobody follows, and rent that leaves room to breathe.";
      },
    },
  ],
};

function moveHome(tx: Tx, rent: number) {
  tx.state.character.homeKey = "harbour_flat";
  tx.state.character.locationKey = "harbour_flat";
  tx.state.character.flags.rentCents = rent;
  const theo = npcByKey(tx.state, "theo");
  if (theo) {
    const rel = relationshipFor(tx.state, theo.id);
    if (rel) rel.flags.livingTogether = false;
  }
}

const familyCall: EventDef = {
  key: "family_call",
  category: "finance",
  importance: "minor",
  trigger: "random",
  weight: 1,
  cooldownDays: 150,
  expiresIn: 2,
  when: (s) => s.save.day > 18,
  title: (s) => (s.character.background === "supported" ? "Dad is very clearly not asking" : "Your brother's school trip"),
  body: (s) =>
    s.character.background === "supported"
      ? "Your dad calls. The boiler's gone and the repair is more than they expected. He's not asking for anything. He's very clearly not asking."
      : "Your mum calls, then calls again. Your younger brother's school trip is $150 and money is tight this month.",
  defaultChoice: "talk",
  choices: [
    {
      key: "send",
      label: "Send $150",
      unavailable: (s) => (canAfford({ state: s }, 150_00, false) ? null : "You don't have $150 in your account."),
      preview: () => ({ costCents: 150_00, benefits: ["Help your family", "Mood"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spend(tx, 150_00, "family", "Sent money home", false);
        adjustStat(tx, "wellbeing", 6);
        return "You send it before you can think too hard. The thank-you message has three exclamation marks and a photo.";
      },
    },
    {
      key: "talk",
      label: "Call back and talk it through",
      preview: () => ({ hours: 1, benefits: ["Connection", "Communication"], risks: ["You can't fix it for them"], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 1);
        gainSkill(tx, "communication", 6);
        adjustStat(tx, "stress", 2);
        adjustStat(tx, "wellbeing", 2);
        return "You talk for an hour. Nothing's solved, but everyone feels less alone with it.";
      },
    },
  ],
};

const laptop: EventDef = {
  key: "laptop_dies",
  rarity: "rare",
  category: "finance",
  importance: "minor",
  trigger: "random",
  weight: 0.5,
  cooldownDays: 300,
  expiresIn: 2,
  when: (s) => isStudent(s) && s.save.day > 40,
  title: () => "Your laptop dies",
  body: () => "A click, a smell of hot dust, a black screen. Your laptop is gone, and coursework is due on Friday.",
  defaultChoice: "library",
  choices: [
    {
      key: "repair",
      label: "Repair it properly ($280)",
      unavailable: (s) => (canAfford({ state: s }, 280_00, true) ? null : "You can't cover $280 right now."),
      preview: () => ({ costCents: 280_00, benefits: ["Back to normal"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spend(tx, 280_00, "repairs", "Laptop repair");
        return "Three days and $280 later, it's back, with a new fan and a slightly judgemental technician.";
      },
    },
    {
      key: "refurb",
      label: "Buy a refurbished one ($140)",
      unavailable: (s) => (canAfford({ state: s }, 140_00, true) ? null : "You can't cover $140 right now."),
      preview: () => ({ costCents: 140_00, benefits: ["Cheaper"], risks: ["It's slow and a little temperamental"], certainty: "certain" }),
      resolve: (tx) => {
        spend(tx, 140_00, "repairs", "Refurbished laptop");
        adjustStat(tx, "stress", 3);
        return "It's slow, the 'E' key sticks, and it works. Mostly.";
      },
    },
    {
      key: "library",
      label: "Use the library computers for a while",
      preview: () => ({ benefits: ["Free"], risks: ["You can't study at home for two weeks"], certainty: "certain" }),
      resolve: (tx) => {
        tx.state.character.flags.noLaptopUntil = tx.state.save.day + 14;
        adjustStat(tx, "stress", 5);
        return "You become a regular on the library's second floor. The machines are old, but they're free.";
      },
    },
  ],
};

const nightOut: EventDef = {
  key: "night_out",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 1,
  cooldownDays: 28,
  expiresIn: 1,
  when: (s) => [3, 4, 5].includes(weekday(s.save.day)) && s.save.hour <= 19 && friendsWhoAreStudents(s, 18).length > 0,
  build: (tx) => {
    const f = pick(tx.state, friendsWhoAreStudents(tx.state, 18));
    return { npcId: f.id };
  },
  title: (s, ev) => `${ctxNpc(s, ev)?.firstName ?? "A friend"}: The Lantern tonight?`,
  body: (s, ev) => {
    const f = ctxNpc(s, ev);
    return `${f?.firstName} texts: there's a band at The Lantern tonight and ${f?.pronouns === "they" ? "they're" : f?.pronouns === "she" ? "she's" : "he's"} not going alone.`;
  },
  npcKey: (s, ev) => ctxNpc(s, ev)?.npcKey ?? null,
  defaultChoice: "decline",
  choices: [
    {
      key: "go",
      label: "Go",
      unavailable: (s) => (s.save.hour > 20 ? "It's too late tonight." : canAfford({ state: s }, 20_00, true) ? null : "You can't afford a night out."),
      preview: () => ({ hours: 4, costCents: 20_00, energy: 18, benefits: ["A good night", "Friendship"], risks: ["Tired tomorrow"], certainty: "likely" }),
      resolve: (tx, ev) => {
        const f = ctxNpc(tx.state, ev)!;
        tx.state.save.hour = Math.max(tx.state.save.hour, 20);
        spendHours(tx, 4);
        spend(tx, 20_00, "social", "Night out at The Lantern");
        adjustStat(tx, "energy", -18);
        adjustStat(tx, "wellbeing", 9);
        adjustStat(tx, "stress", -8);
        adjustRelationship(tx, f, { closeness: 7, trust: 3, romance: 1 }, "A night out at The Lantern");
        if (chance(tx.state, 0.25)) remember(tx, f, "shared", `A great night at The Lantern with ${tx.state.character.firstName}.`, 2);
        return `The band is loud and mostly in tune. You and ${f.firstName} end up talking outside until the ferry horn goes at midnight.`;
      },
    },
    {
      key: "decline",
      label: "Not tonight",
      preview: () => ({ benefits: ["Keep your evening"], risks: [], certainty: "certain" }),
      resolve: (tx, ev) => {
        const f = ctxNpc(tx.state, ev);
        if (f) adjustRelationship(tx, f, { closeness: -1 }, "Turned down a night out");
        return "You send a regretful emoji. Probably the right call. Probably.";
      },
    },
  ],
};

const hackathon: EventDef = {
  key: "hackathon",
  rarity: "rare",
  category: "academic",
  importance: "minor",
  trigger: "random",
  weight: 0.8,
  cooldownDays: 150,
  expiresIn: 2,
  when: (s) => isStudent(s) && weekday(s.save.day) === 5 && s.save.hour <= 10 && skillLevel(s, "programming") >= 16,
  title: () => "Harbour Hack is this weekend",
  body: () => "Twenty-four hours, sixty teams, a $750 prize for the best project. Ada's team has a spare seat; so does Theo's, though Theo's plan is 'vibes'.",
  defaultChoice: "skip",
  choices: [
    {
      key: "enter",
      label: "Enter",
      preview: (s) => ({ hours: 12, energy: 45, benefits: ["A lot of programming, fast", "A portfolio project", "A shot at $750"], risks: ["Exhausting"], certainty: certainty(checkChance(s, "programming", 45)) }),
      resolve: (tx) => {
        spendHours(tx, 12);
        adjustStat(tx, "energy", -45);
        gainSkill(tx, "programming", 55);
        gainSkill(tx, "creativity", 18);
        tx.state.character.flags.projects = Number(tx.state.character.flags.projects ?? 0) + 1;
        const teammate = met(tx.state, "ada") ? npc(tx.state, "ada") : npc(tx.state, "theo");
        meet(tx, teammate, "penhallow_library");
        adjustRelationship(tx, teammate, { closeness: 8, trust: 6 }, "Built something together at Harbour Hack");
        if (roll(tx.state) < checkChance(tx.state, "programming", 45)) {
          earn(tx, 750_00, "prize", "Harbour Hack first prize");
          addStory(tx, { category: "achievement", title: "Won Harbour Hack", body: `Built a ferry-tracking app with ${teammate.firstName} in 24 hours.`, significance: 2, npcId: teammate.id });
          return `At 4am you and ${teammate.firstName} get the ferry tracker working. At 6pm the judges call your names. $750 and a very small trophy.`;
        }
        addStory(tx, { category: "education", title: "Built a project at Harbour Hack", body: `24 hours with ${teammate.firstName}. No prize, real code.`, significance: 1, npcId: teammate.id });
        return `No prize (the winners built a robot that folds laundry), but you shipped something real with ${teammate.firstName}, and it's going on your CV.`;
      },
    },
    { key: "skip", label: "Skip it", preview: () => ({ benefits: ["A normal weekend"], risks: [], certainty: "certain" }), resolve: () => "You sleep in. Your phone fills up with photos of people eating pizza at 3am." },
  ],
};

const clubElection: EventDef = {
  key: "club_election",
  category: "social",
  importance: "minor",
  trigger: "condition",
  cooldownDays: 200,
  expiresIn: 4,
  when: (s) => (currentEducation(s)?.termsCompleted ?? 0) >= 2 && activeClubs(s).some((m) => m.standing >= 55 && !s.character.flags[`officer_${m.clubKey}`]),
  build: (tx) => {
    const m = activeClubs(tx.state).find((x) => x.standing >= 55 && !tx.state.character.flags[`officer_${x.clubKey}`]);
    return m ? { clubKey: m.clubKey } : null;
  },
  title: (s, ev) => `${CLUB_BY_KEY[String(ev.context.clubKey)]?.name}: officer elections`,
  body: (s, ev) => `${CLUB_BY_KEY[String(ev.context.clubKey)]?.name} is electing officers for next year, and a few people have said you should run.`,
  defaultChoice: "decline",
  choices: [
    {
      key: "run",
      label: "Run for a role",
      preview: (s) => ({ hours: 2, benefits: ["Leadership experience", "Looks good on applications"], risks: ["You might lose in public"], certainty: certainty(checkChance(s, "leadership", 30, 0.15)) }),
      resolve: (tx, ev) => {
        spendHours(tx, 2);
        const key = String(ev.context.clubKey);
        const club = CLUB_BY_KEY[key]!;
        gainSkill(tx, "leadership", 14);
        if (roll(tx.state) < checkChance(tx.state, "leadership", 30, 0.15)) {
          tx.state.character.flags[`officer_${key}`] = true;
          const m = activeClubs(tx.state).find((x) => x.clubKey === key);
          if (m) m.standing = Math.min(100, m.standing + 15);
          award(tx, "club_officer");
          addStory(tx, { category: "life", title: `Elected officer of ${club.name}`, body: "A short speech, a show of hands, a new set of responsibilities.", significance: 2 });
          return "Your speech is two minutes long and mostly honest. You win by four votes.";
        }
        adjustStat(tx, "wellbeing", -4);
        return "You lose to someone who brought cupcakes. Noted for next time.";
      },
    },
    { key: "decline", label: "Not this year", preview: () => ({ benefits: ["Fewer commitments"], risks: [], certainty: "certain" }), resolve: () => "You vote for someone else and feel relieved." },
  ],
};

const burnout: EventDef = {
  key: "burnout",
  category: "health",
  importance: "major",
  trigger: "condition",
  cooldownDays: 21,
  expiresIn: 2,
  when: (s) => s.character.stress >= 85,
  title: () => "You've read this paragraph four times",
  body: () => "Your hands shake a little holding coffee. You read the same paragraph four times. Something has to give.",
  defaultChoice: "push",
  choices: [
    {
      key: "rest",
      label: "Take the rest of the day off",
      preview: () => ({ benefits: ["Stress down sharply", "Energy back"], risks: ["Lose the rest of today"], certainty: "certain" }),
      resolve: (tx) => {
        tx.state.save.hour = 24;
        adjustStat(tx, "stress", -30);
        adjustStat(tx, "wellbeing", 10);
        adjustStat(tx, "energy", 25);
        for (const c of activeCareers(tx.state)) if (c.kind !== "part_time") c.metrics.ptoDay = tx.state.save.day;
        return "You turn your phone off and sleep in the afternoon like a child. It's the best decision you've made all month.";
      },
    },
    {
      key: "talk",
      label: "Talk to someone you trust",
      unavailable: (s) => (closestFriend(s, 40) ? null : "You'd need someone you're close to."),
      preview: (s) => ({ hours: 2, benefits: ["Stress down", `${closestFriend(s, 40)?.firstName ?? "A friend"}'s trust`], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 2);
        const f = closestFriend(tx.state, 40)!;
        adjustStat(tx, "stress", -18);
        adjustRelationship(tx, f, { closeness: 5, trust: 7 }, "Opened up about burning out");
        remember(tx, f, "confided", `${tx.state.character.firstName} admitted they were burning out.`, 4);
        return `${f.firstName} listens, then makes you eat something. You leave lighter.`;
      },
    },
    {
      key: "push",
      label: "Push through",
      preview: () => ({ benefits: ["Keep your schedule"], risks: ["You might get ill"], certainty: "uncertain" }),
      resolve: (tx) => {
        if (chance(tx.state, 0.5)) {
          adjustStat(tx, "energy", -30);
          adjustStat(tx, "wellbeing", -12);
          for (const e of activeEnrollments(tx.state)) e.mastery = round1(Math.max(0, e.mastery - 3));
          return "You push through. Two days later a fever flattens you for a weekend. Your body made the decision for you.";
        }
        adjustStat(tx, "stress", 3);
        return "You grit your teeth and keep going. You make it. This time.";
      },
    },
  ],
};

const birthday: EventDef = {
  key: "birthday",
  category: "life",
  importance: "minor",
  trigger: "condition",
  cooldownDays: 300,
  expiresIn: 1,
  when: (s) => daysUntilBirthday(s.character.birthDay, s.save.day) === 0,
  title: (s) => `${Math.floor((s.save.day - s.character.birthDay) / 364)}, as of this morning`,
  body: (s) => {
    const f = closestFriend(s, 30);
    return f
      ? `${f.firstName} has stuck a candle in a muffin and is pretending it's a cake. There's a card too, signed by people you didn't know knew.`
      : "Nobody here knows it's your birthday yet. Your phone buzzes once before 8am: home, as always, first.";
  },
  defaultChoice: "quiet",
  choices: [
    {
      key: "party",
      label: "Get your friends together",
      unavailable: (s) => (s.npcs.filter((n) => (relationshipFor(s, n.id)?.closeness ?? 0) >= 30).length >= 1 ? null : "You'd need a few friends first."),
      preview: () => ({ hours: 4, costCents: 40_00, benefits: ["Time with your friends"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 4);
        spend(tx, 40_00, "social", "Birthday drinks");
        adjustStat(tx, "wellbeing", 12);
        const friends = tx.state.npcs.filter((n) => (relationshipFor(tx.state, n.id)?.closeness ?? 0) >= 30);
        for (const f of friends) adjustRelationship(tx, f, { closeness: 4 }, "Celebrated your birthday together");
        return `${friends.map((f) => f.firstName).join(", ")} turn up with a cake that says your name, spelled almost right.`;
      },
    },
    { key: "quiet", label: "Keep it quiet", preview: () => ({ benefits: ["A calm day"], risks: [], certainty: "certain" }), resolve: (tx) => { adjustStat(tx, "wellbeing", 3); return "A call from home, a good dinner, an early night."; } },
  ],
};

const incident: EventDef = {
  key: "incident",
  category: "career",
  importance: "major",
  trigger: "random",
  weight: 1.2,
  cooldownDays: 35,
  expiresIn: 1,
  when: (s) => !isWeekend(s.save.day) && activeCareers(s).some((c) => c.trackKey === "software" && c.kind !== "part_time"),
  title: () => "Production is down",
  body: () => "11:40am. Alerts everywhere: the port's scheduling system is timing out, ships are queueing, and the incident channel has 40 people in it. Your on-call senior is on a plane.",
  defaultChoice: "escalate",
  choices: [
    {
      key: "lead",
      label: "Take the lead on the fix",
      preview: (s) => ({ hours: 3, energy: 20, benefits: ["A big boost to your reputation if it goes well"], risks: ["A visible failure if it doesn't"], certainty: certainty(checkChance(s, "analysis", 45, 0.05)) }),
      resolve: (tx) => {
        spendHours(tx, 3);
        adjustStat(tx, "energy", -20);
        adjustStat(tx, "stress", 10);
        gainSkill(tx, "analysis", 25);
        const c = activeCareers(tx.state).find((x) => x.trackKey === "software" && x.kind !== "part_time")!;
        if (roll(tx.state) < checkChance(tx.state, "analysis", 45, 0.05)) {
          c.performance = round1(clamp(c.performance + 8, 0, 100));
          c.metrics.quality = (c.metrics.quality ?? 0) + 12;
          addStory(tx, { category: "career", title: "Fixed a production outage", body: "A misconfigured connection pool. You found it in forty minutes.", significance: 1 });
          return "You spot it in the logs: a connection pool set to five. One line. The graphs drop back to green. Somebody posts a gif of you in the channel.";
        }
        c.performance = round1(clamp(c.performance - 4, 0, 100));
        return "You chase the wrong theory for an hour before a senior lands and finds it. Nobody's angry, but nobody's posting gifs either.";
      },
    },
    {
      key: "escalate",
      label: "Escalate and support",
      preview: () => ({ hours: 2, benefits: ["Safe", "Collaboration"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 2);
        const c = activeCareers(tx.state).find((x) => x.trackKey === "software" && x.kind !== "part_time")!;
        c.metrics.collaboration = (c.metrics.collaboration ?? 0) + 5;
        gainSkill(tx, "communication", 8);
        return "You page the secondary on-call, keep notes, and run the status updates. Boring, useful, noticed.";
      },
    },
  ],
};

const clientPushback: EventDef = {
  key: "client_pushback",
  category: "career",
  importance: "major",
  trigger: "random",
  weight: 1.2,
  cooldownDays: 35,
  expiresIn: 1,
  when: (s) => !isWeekend(s.save.day) && activeCareers(s).some((c) => c.trackKey === "consulting" && c.kind !== "part_time"),
  title: () => "The client hates the deck",
  body: (s) => {
    const c = activeCareers(s).find((x) => x.trackKey === "consulting");
    return `The ${c ? engagementClient(c).split(": ")[0] : "client"} team pushed back hard in this morning's review: "This isn't what we asked for." Your manager wants a plan by tonight.`;
  },
  defaultChoice: "escalate",
  choices: [
    {
      key: "defend",
      label: "Walk them through the logic",
      preview: (s) => ({ hours: 2, benefits: ["Client trust, if you land it"], risks: ["Digging the hole deeper"], certainty: certainty(checkChance(s, "communication", 45)) }),
      resolve: (tx) => {
        spendHours(tx, 2);
        const c = activeCareers(tx.state).find((x) => x.trackKey === "consulting" && x.kind !== "part_time")!;
        gainSkill(tx, "communication", 18);
        if (roll(tx.state) < checkChance(tx.state, "communication", 45)) {
          c.metrics.engClient = (c.metrics.engClient ?? 0) + 18;
          c.performance = round1(clamp(c.performance + 5, 0, 100));
          return "You ask what they were hoping to see, then show them it was on slide 9 all along, just framed wrong. By the end they're nodding.";
        }
        c.metrics.engClient = Math.max(0, (c.metrics.engClient ?? 0) - 10);
        return "You explain. They explain back, louder. The meeting ends with an action item that is mostly you.";
      },
    },
    {
      key: "rework",
      label: "Rework it overnight",
      preview: () => ({ hours: 5, energy: 25, benefits: ["Deliverables"], risks: ["Worse mood", "A very late night"], certainty: "likely" }),
      resolve: (tx) => {
        spendHours(tx, 5);
        adjustStat(tx, "energy", -25);
        adjustStat(tx, "stress", 10);
        const c = activeCareers(tx.state).find((x) => x.trackKey === "consulting" && x.kind !== "part_time")!;
        c.metrics.engOutput = (c.metrics.engOutput ?? 0) + 16;
        gainSkill(tx, "writing", 16);
        return "By 2am the deck has a new story and twelve fewer slides. It's better. You're worse.";
      },
    },
    {
      key: "escalate",
      label: "Ask your manager to lead",
      preview: () => ({ benefits: ["Safe"], risks: ["A small dent in how independent you look"], certainty: "certain" }),
      resolve: (tx) => {
        const c = activeCareers(tx.state).find((x) => x.trackKey === "consulting" && x.kind !== "part_time")!;
        c.performance = round1(clamp(c.performance - 2, 0, 100));
        return "Your manager handles it in twenty minutes. You take notes, and learn more than you'd like to admit.";
      },
    },
  ],
};

const recruiter: EventDef = {
  key: "recruiter",
  category: "career",
  importance: "minor",
  trigger: "random",
  weight: 0.6,
  cooldownDays: 160,
  expiresIn: 4,
  when: (s) => activeCareers(s).some((c) => c.kind === "full_time" && s.save.day - c.startDay >= 180),
  build: (tx) => {
    const current = activeCareers(tx.state).find((c) => c.kind === "full_time")!;
    const options = POSITIONS.filter((p) => p.kind === "full_time" && p.orgKey !== current.orgKey);
    const p = pick(tx.state, options);
    return { positionKey: p.key };
  },
  title: (s, ev) => `A recruiter from ${ORG_BY_KEY[POSITION_BY_KEY[String(ev.context.positionKey)]?.orgKey ?? ""]?.name}`,
  body: (s, ev) => {
    const p = POSITION_BY_KEY[String(ev.context.positionKey)];
    return `A message lands: "Your name came up. We're hiring a ${p?.title}. Would you be open to a conversation?" Changing jobs is always possible. It's never free.`;
  },
  defaultChoice: "pass",
  choices: [
    {
      key: "talk",
      label: "Take the call",
      unavailable: (s, ev) => {
        const p = POSITION_BY_KEY[String(ev.context.positionKey)];
        return p && p.requirements.every((r) => r.kind !== "skill" || skillLevel(s, r.key) >= r.min) ? null : "You don't meet their minimum skills yet.";
      },
      preview: () => ({ hours: 1, benefits: ["Skip straight to an interview"], risks: ["None, yet"], certainty: "certain" }),
      resolve: (tx, ev) => {
        spendHours(tx, 1);
        const p = POSITION_BY_KEY[String(ev.context.positionKey)]!;
        const app = {
          id: tx.ctx.newId(),
          saveId: tx.state.save.id,
          positionKey: p.key,
          status: "interviewing" as const,
          appliedDay: tx.state.save.day,
          nextStepDay: tx.state.save.day + 6,
          score: p.bar + 4,
          note: "Recruited directly.",
        };
        tx.state.applications.push(app);
        createEvent(tx, "interview", { applicationId: app.id, positionKey: p.key }, 5);
        return "A friendly half hour. They want you to come in and meet the team.";
      },
    },
    { key: "pass", label: "Politely pass", preview: () => ({ benefits: ["Stay focused where you are"], risks: [], certainty: "certain" }), resolve: () => "You thank them and archive the thread. Nice to be asked." },
  ],
};

const weekendTrip: EventDef = {
  key: "weekend_trip",
  rarity: "rare",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 0.6,
  cooldownDays: 90,
  expiresIn: 1,
  when: (s) => weekday(s.save.day) === 5 && s.save.hour <= 10 && !!closestFriend(s, 45),
  build: (tx) => ({ npcId: closestFriend(tx.state, 45)!.id }),
  title: (s, ev) => `${ctxNpc(s, ev)?.firstName} wants to go to the coast`,
  body: (s, ev) => `"Train to Saltmere, fish and chips, back by tonight. Come on." ${ctxNpc(s, ev)?.firstName} has already bought one ticket.`,
  npcKey: (s, ev) => ctxNpc(s, ev)?.npcKey ?? null,
  defaultChoice: "pass",
  choices: [
    {
      key: "go",
      label: "Go",
      unavailable: (s) => (canAfford({ state: s }, 65_00, true) ? null : "You can't afford the trip."),
      preview: () => ({ hours: 11, costCents: 65_00, energy: 10, benefits: ["A real break", "A memory with a friend"], risks: ["Your whole Saturday"], certainty: "certain" }),
      resolve: (tx, ev) => {
        const f = ctxNpc(tx.state, ev)!;
        spendHours(tx, 11);
        spend(tx, 65_00, "travel", "Day trip to Saltmere");
        adjustStat(tx, "stress", -18);
        adjustStat(tx, "wellbeing", 14);
        adjustRelationship(tx, f, { closeness: 9, trust: 6, romance: 2 }, "A day trip to the coast together");
        remember(tx, f, "shared", `The day at Saltmere with ${tx.state.character.firstName}.`, 4);
        addStory(tx, { category: "relationships", title: `A day at the coast with ${f.firstName}`, body: "Cold sea, hot chips, a long train home.", significance: 1, npcId: f.id });
        return `The sea is freezing. The chips are perfect. On the train home ${f.firstName} falls asleep on your shoulder.`;
      },
    },
    { key: "pass", label: "Pass this time", preview: () => ({ benefits: ["Keep your weekend"], risks: [], certainty: "certain" }), resolve: () => "You stay in Larkhaven. The photos look lovely." },
  ],
};

const lostWallet: EventDef = {
  key: "lost_wallet",
  rarity: "rare",
  category: "life",
  importance: "minor",
  trigger: "random",
  weight: 0.4,
  cooldownDays: 400,
  expiresIn: 1,
  when: (s) => s.save.day > 14,
  title: () => "A wallet on the bus seat",
  body: () => "Forty dollars, a student card, and a photo of a dog in a raincoat. Nobody else has noticed.",
  defaultChoice: "return",
  choices: [
    {
      key: "return",
      label: "Hand it in",
      preview: () => ({ hours: 0.5, benefits: ["A clear conscience"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 0.5);
        adjustStat(tx, "wellbeing", 4);
        return "The owner emails you a photo of the dog to say thanks. The dog is still in the raincoat.";
      },
    },
    {
      key: "keep",
      label: "Keep the cash",
      preview: () => ({ benefits: ["$40"], risks: ["It might sit badly with you"], certainty: "certain" }),
      resolve: (tx) => {
        earn(tx, 40_00, "other", "Cash from a found wallet");
        adjustStat(tx, "wellbeing", -6);
        tx.state.character.flags.keptWallet = true;
        return "You hand in the wallet, minus the cash. You think about the dog in the raincoat more than you'd like.";
      },
    },
  ],
};

const pitchNight: EventDef = {
  key: "pitch_night",
  category: "career",
  importance: "minor",
  trigger: "random",
  weight: 0.9,
  cooldownDays: 70,
  expiresIn: 2,
  when: (s) => activeClubs(s).some((m) => m.clubKey === "founders_guild") && weekday(s.save.day) <= 3,
  title: () => "Demo night at Foundry Nine",
  body: () => "The Founders' Guild has five slots at Friday's demo night, in front of real founders and one actual investor. Jonah has saved you one, 'if you want it'.",
  defaultChoice: "watch",
  choices: [
    {
      key: "pitch",
      label: "Pitch an idea",
      preview: (s) => ({ hours: 4, energy: 15, benefits: ["Business and leadership", "Get noticed"], risks: ["Bombing in public"], certainty: certainty(checkChance(s, "business", 30, 0.1)) }),
      resolve: (tx) => {
        spendHours(tx, 4);
        adjustStat(tx, "energy", -15);
        gainSkill(tx, "business", 20);
        gainSkill(tx, "leadership", 14);
        const d = npc(tx.state, "desmond");
        meet(tx, d, "foundry_nine");
        if (roll(tx.state) < checkChance(tx.state, "business", 30, 0.1)) {
          adjustRelationship(tx, d, { closeness: 12, trust: 8 }, "Gave a sharp pitch at demo night");
          addStory(tx, { category: "career", title: "Pitched at demo night", body: "Desmond Clarke found you afterwards to say it was the best of the night.", significance: 2, npcId: d.id });
          return "Three minutes, one slide, one clear problem. Afterwards Desmond Clarke finds you: \"That was the only pitch tonight that started with a customer.\"";
        }
        adjustRelationship(tx, d, { closeness: 4 }, "Pitched at demo night");
        return "Your demo freezes and your joke lands on silence. Desmond tells you afterwards his first pitch was worse. You don't fully believe him.";
      },
    },
    {
      key: "watch",
      label: "Just watch",
      preview: () => ({ hours: 3, benefits: ["Learn from others"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spendHours(tx, 3);
        gainSkill(tx, "business", 8);
        meet(tx, npc(tx.state, "desmond"), "foundry_nine");
        return "You watch five pitches. Two were good. You start a note on your phone called 'ideas'.";
      },
    },
  ],
};

// ── Scenarios: small, specific moments that only make sense in this life ────────

const pronoun = (n: Npc | undefined, forms: { they: string; she: string; he: string }) => forms[n?.pronouns ?? "they"];

const wrongChat: EventDef = {
  key: "wrong_chat",
  rarity: "rare",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 0.6,
  cooldownDays: 160,
  expiresIn: 1,
  when: (s) => s.save.day > 14 && friendsWhoAreStudents(s, 15).length >= 1,
  build: (tx) => ({ npcId: pick(tx.state, friendsWhoAreStudents(tx.state, 15)).id }),
  title: () => "You sent it to the wrong chat",
  body: (s, ev) => {
    const f = ctxNpc(s, ev);
    return `It was meant for one person. It went to the whole floor group chat: forty seconds of you doing an impression of how ${f?.firstName} orders coffee. Eleven people have seen it, including ${f?.firstName}.`;
  },
  npcKey: (s, ev) => ctxNpc(s, ev)?.npcKey ?? null,
  defaultChoice: "delete",
  choices: [
    {
      key: "own_it",
      label: "Find them and apologise in person",
      preview: (s, ev) => ({ hours: 0.5, benefits: ["Could bring you closer"], risks: ["It might still sting"], certainty: certainty(checkChance(s, "communication", 30, closeness(s, ctxNpc(s, ev)?.npcKey ?? "") / 200)) }),
      resolve: (tx, ev) => {
        const f = ctxNpc(tx.state, ev)!;
        spendHours(tx, 0.5);
        if (chance(tx.state, checkChance(tx.state, "communication", 30, closeness(tx.state, f.npcKey) / 200))) {
          adjustRelationship(tx, f, { closeness: 6, trust: 4 }, "Apologised for the voice note");
          remember(tx, f, "shared", `${tx.state.character.firstName} owned up to the coffee impression in person.`, 2);
          return `${f.firstName} makes you do it again, live, then does an impression of you apologising. It's better than yours.`;
        }
        adjustRelationship(tx, f, { closeness: -2, trust: -4 }, "The voice note");
        return `${f.firstName} says it's fine. It isn't, quite, for a few days.`;
      },
    },
    {
      key: "double_down",
      label: "Post a second impression, of yourself",
      preview: (s) => ({ benefits: ["Turns it into a bit"], risks: ["Could look like you don't care"], certainty: certainty(checkChance(s, "creativity", 30)) }),
      resolve: (tx, ev) => {
        const f = ctxNpc(tx.state, ev)!;
        gainSkill(tx, "creativity", 8);
        if (chance(tx.state, checkChance(tx.state, "creativity", 30))) {
          adjustRelationship(tx, f, { closeness: 4 }, "Made the voice note a joke on yourself");
          adjustStat(tx, "stress", -2);
          return `Your impression of yourself sneezing mid-sentence gets more reactions than the first one. ${f.firstName} replies with a voice note of their own.`;
        }
        adjustRelationship(tx, f, { closeness: -5, trust: -3 }, "Doubled down on the voice note");
        return "Nobody laughs at the second one. The chat goes quiet in a way you can feel.";
      },
    },
    {
      key: "delete",
      label: "Delete it and say nothing",
      preview: () => ({ benefits: ["No awkward conversation"], risks: ["People saw it anyway"], certainty: "certain" }),
      resolve: (tx, ev) => {
        const f = ctxNpc(tx.state, ev);
        if (f) adjustRelationship(tx, f, { trust: -6 }, "Deleted the voice note without a word");
        adjustStat(tx, "stress", 6);
        return "It's gone from the chat. It isn't gone from eleven heads.";
      },
    },
  ],
};

const slideError: EventDef = {
  key: "slide_error",
  rarity: "rare",
  category: "academic",
  importance: "minor",
  trigger: "random",
  weight: 0.5,
  once: true,
  expiresIn: 1,
  when: (s) => isStudent(s) && s.save.day > 16 && activeEnrollments(s).length > 0 && weekday(s.save.day) <= 4,
  title: () => "Line four of the proof is wrong",
  body: () =>
    "Halfway through the lecture, Professor Brandt writes a proof across three boards. Line four doesn't follow from line three. You're almost sure. Two hundred people are copying it down.",
  npcKey: () => "brandt",
  defaultChoice: "let_go",
  choices: [
    {
      key: "raise_hand",
      label: "Put your hand up",
      preview: (s) => ({ benefits: ["Brandt will remember you"], risks: ["Being wrong in front of everyone"], certainty: certainty(checkChance(s, "analysis", 35)) }),
      resolve: (tx) => {
        const b = npc(tx.state, "brandt");
        meet(tx, b, "quad");
        if (chance(tx.state, checkChance(tx.state, "analysis", 35))) {
          adjustRelationship(tx, b, { closeness: 8, trust: 6 }, "Caught an error in lecture");
          gainSkill(tx, "analysis", 15);
          tx.state.character.flags.brandtNoticed = true;
          addStory(tx, { category: "education", title: "Corrected Professor Brandt in lecture", body: "Line four of the proof was wrong, and you said so out loud.", significance: 1, npcId: b.id });
          return "Brandt stares at the board for a long five seconds, then rubs out line four. \"Yes. Thank you. Come and see me after.\"";
        }
        adjustStat(tx, "stress", 6);
        adjustStat(tx, "wellbeing", -4);
        gainSkill(tx, "analysis", 6);
        return "You were wrong. Brandt explains why, kindly, with two hundred people listening. You will never forget this proof now.";
      },
    },
    {
      key: "email",
      label: "Email him after the lecture",
      preview: () => ({ hours: 0.5, benefits: ["No audience if you're wrong"], risks: [], certainty: "likely" }),
      resolve: (tx) => {
        const b = npc(tx.state, "brandt");
        spendHours(tx, 0.5);
        meet(tx, b, "quad");
        adjustRelationship(tx, b, { closeness: 4, trust: 4 }, "Emailed about the proof");
        gainSkill(tx, "analysis", 8);
        return "His reply comes at 11pm: \"Correct. Corrected. Most people don't check.\" That's it. You read it four times.";
      },
    },
    {
      key: "let_go",
      label: "Copy it down like everyone else",
      preview: () => ({ benefits: ["No risk"], risks: [], certainty: "certain" }),
      resolve: () => "Next week Brandt fixes it himself. \"Someone should have stopped me,\" he says, looking straight at the middle rows.",
    },
  ],
};

const viralPost: EventDef = {
  key: "viral_post",
  rarity: "legendary",
  category: "finance",
  importance: "minor",
  trigger: "random",
  weight: 0.35,
  once: true,
  expiresIn: 2,
  when: (s) => isStudent(s) && s.save.day > 24,
  title: () => "The fish pie went viral",
  body: () =>
    "You posted a photo of tonight's dining hall fish pie with the caption \"the harbour wants it back\". It has four thousand likes. Tidewater Kombucha has messaged: $150 for one photo of you holding their drink.",
  defaultChoice: "decline",
  choices: [
    {
      key: "take",
      label: "Take the $150",
      preview: () => ({ benefits: ["$150"], risks: ["Your friends will see it"], certainty: "certain" }),
      resolve: (tx) => {
        earn(tx, 150_00, "income", "Tidewater Kombucha sponsored post");
        return "The kombucha photo gets nine likes, three of them from people mocking you. Tidewater pays the same day.";
      },
    },
    {
      key: "counter",
      label: "Ask for $400",
      preview: (s) => ({ benefits: ["$400 if they agree"], risks: ["They might walk away"], certainty: certainty(checkChance(s, "business", 35)) }),
      resolve: (tx) => {
        gainSkill(tx, "business", 10);
        if (chance(tx.state, checkChance(tx.state, "business", 35))) {
          earn(tx, 400_00, "income", "Tidewater Kombucha sponsored post");
          return "A long pause, then: \"$400, two photos, and you have to look like you're enjoying it.\" You do your best.";
        }
        return "Tidewater stops replying. A week later a first-year on your floor is holding the same bottle in the same pose.";
      },
    },
    {
      key: "decline",
      label: "Keep the fish pie pure",
      preview: () => ({ benefits: ["Your dignity"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        adjustStat(tx, "wellbeing", 3);
        return "The dining hall puts the fish pie back on the menu and calls it \"by popular demand\". You choose to believe this is about you.";
      },
    },
  ],
};

const gullChick: EventDef = {
  key: "gull_chick",
  rarity: "rare",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 0.6,
  once: true,
  expiresIn: 3,
  when: (s) => isStudent(s) && s.save.day > 12 && met(s, "theo") && s.character.homeKey === "fenwick_hall",
  title: () => "The shoebox on Theo's desk is chirping",
  body: () =>
    "Theo found a gull chick by the ferry terminal. It's in a shoebox lined with one of your T-shirts. \"Just until it can fly,\" he says. Wexler Hall doesn't allow animals, and Nadia does room checks on Thursday.",
  npcKey: () => "theo",
  defaultChoice: "rescue",
  choices: [
    {
      key: "cover",
      label: "Hide it during the room check",
      preview: () => ({ benefits: ["Theo will owe you one"], risks: ["Getting caught with a seagull"], certainty: "uncertain" }),
      resolve: (tx) => {
        const theo = npc(tx.state, "theo");
        if (chance(tx.state, 0.6)) {
          adjustRelationship(tx, theo, { closeness: 8, trust: 8 }, "Hid the gull chick");
          remember(tx, theo, "shared", `${tx.state.character.firstName} hid the gull chick in the wardrobe during room checks.`, 3);
          return "The chick stays silent in the wardrobe for the whole inspection, then screams the moment Nadia leaves. Theo names it after you.";
        }
        adjustRelationship(tx, theo, { closeness: 5, trust: 4 }, "Tried to hide the gull chick");
        adjustStat(tx, "stress", 5);
        return "It screams mid-inspection. Nadia sighs, takes a photo of it \"for the hall newsletter\" and gives you until Sunday.";
      },
    },
    {
      key: "rescue",
      label: "Take it to the harbour wildlife rescue together",
      preview: () => ({ hours: 2, energy: 6, benefits: ["Time with Theo", "A clear conscience"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        const theo = npc(tx.state, "theo");
        spendHours(tx, 2);
        adjustStat(tx, "energy", -6);
        adjustStat(tx, "wellbeing", 5);
        adjustRelationship(tx, theo, { closeness: 5, trust: 3 }, "Took the gull chick to the rescue");
        return "The volunteer, Pam, says it's a herring gull and will be fine. Theo asks for updates. Pam sends one every Friday for a month.";
      },
    },
    {
      key: "report",
      label: "Tell Nadia before she finds it",
      preview: () => ({ benefits: ["No risk to your room"], risks: ["Theo won't forget it"], certainty: "certain" }),
      resolve: (tx) => {
        const theo = npc(tx.state, "theo");
        adjustRelationship(tx, theo, { closeness: -6, trust: -10 }, "Reported the gull chick");
        const nadia = npcByKey(tx.state, "nadia");
        if (nadia && met(tx.state, "nadia")) adjustRelationship(tx, nadia, { trust: 4 }, "Reported the gull chick");
        return "Nadia handles it nicely. Theo doesn't speak to you until Monday, and calls you \"the authorities\" for the rest of term.";
      },
    },
  ],
};

const leakedExam: EventDef = {
  key: "leaked_exam",
  rarity: "rare",
  category: "academic",
  importance: "major",
  trigger: "random",
  weight: 0.5,
  cooldownDays: 300,
  expiresIn: 1,
  when: (s) => {
    const t = termAt(s.save.day);
    return isStudent(s) && activeEnrollments(s).length > 0 && t.week !== null && t.week >= 5 && t.week <= 7;
  },
  build: (tx) => ({ enrollmentId: pick(tx.state, activeEnrollments(tx.state)).id }),
  title: () => "MIDTERM_FINAL_v2.pdf",
  body: (s, ev) => {
    const e = s.enrollments.find((x) => x.id === ev.context.enrollmentId);
    const course = e ? COURSE_BY_KEY[e.courseKey] : undefined;
    return `Someone in the ${course?.code ?? "course"} group chat posts a PDF with the message "not saying where this came from". It looks like next week's exam. Thirty people have opened it.`;
  },
  defaultChoice: "ignore",
  choices: [
    {
      key: "open",
      label: "Open it",
      preview: () => ({ benefits: ["A better grade, if nobody finds out"], risks: ["An academic integrity hearing"], certainty: "uncertain" }),
      resolve: (tx, ev) => {
        const e = tx.state.enrollments.find((x) => x.id === ev.context.enrollmentId);
        if (chance(tx.state, 0.3)) {
          if (e) e.mastery = clamp(e.mastery - 10, 0, 100);
          adjustStat(tx, "stress", 15);
          adjustStat(tx, "wellbeing", -10);
          tx.state.character.flags.integrityWarning = true;
          addStory(tx, { category: "education", title: "Academic integrity hearing", body: "The leaked exam was traced. Everyone who opened it got a formal warning and a rewritten exam.", significance: 2 });
          return "The department traces the file within a day. You get a formal warning, a harder rewritten exam, and a very quiet meeting with your adviser.";
        }
        if (e) e.mastery = clamp(e.mastery + 8, 0, 100);
        adjustStat(tx, "wellbeing", -4);
        tx.state.character.flags.openedLeak = true;
        return "Nobody finds out. The exam is word for word what you saw. You get a good mark, and you know exactly why.";
      },
    },
    {
      key: "report",
      label: "Tell the professor, anonymously",
      preview: () => ({ benefits: ["A fair exam for everyone"], risks: ["Thirty people want to know who did it"], certainty: "certain" }),
      resolve: (tx) => {
        adjustStat(tx, "stress", 3);
        adjustStat(tx, "wellbeing", 4);
        return "The exam is rewritten overnight. The group chat spends a week guessing who reported it. Nobody guesses you.";
      },
    },
    {
      key: "ignore",
      label: "Mute the chat and study",
      preview: () => ({ hours: 2, benefits: ["You actually learn it"], risks: [], certainty: "certain" }),
      resolve: (tx, ev) => {
        spendHours(tx, 2);
        const e = tx.state.enrollments.find((x) => x.id === ev.context.enrollmentId);
        if (e) e.mastery = clamp(e.mastery + 3, 0, 100);
        gainSkill(tx, "analysis", 6);
        return "You mute the chat and do the problem sets the slow way. Whatever happens next week, it's yours.";
      },
    },
  ],
};

const lastFerry: EventDef = {
  key: "last_ferry",
  rarity: "rare",
  category: "career",
  importance: "minor",
  trigger: "random",
  weight: 0.4,
  once: true,
  expiresIn: 1,
  when: (s) => s.save.day > 60 && !met(s, "desmond"),
  title: () => "The last ferry has one other passenger",
  body: () =>
    "The 11pm ferry across the harbour is empty except for a man in muddy boots with a cool box on his knees. It's full of soil samples, he explains, unprompted. Then he asks if you know anything about moisture sensors.",
  npcKey: () => "desmond",
  defaultChoice: "headphones",
  choices: [
    {
      key: "talk",
      label: "Ask what the soil is for",
      preview: (s) => ({ benefits: ["Someone worth knowing"], risks: [], certainty: skillLevel(s, "programming") >= 30 ? "likely" : "uncertain" }),
      resolve: (tx) => {
        const d = npc(tx.state, "desmond");
        meet(tx, d, "the late ferry");
        const technical = skillLevel(tx.state, "programming") >= 30;
        adjustRelationship(tx, d, { closeness: 6, trust: technical ? 6 : 2 }, "Talked on the late ferry");
        if (technical) tx.state.character.flags.desmondContact = true;
        return technical
          ? "By the time you dock you've sketched a cheaper sensor on the back of his ferry ticket. He takes a photo of it. \"Come by Foundry Nine. I mean it.\""
          : "He talks about farms for twenty minutes and you understand about half. He's the happiest person you've met in Larkhaven. He gives you a card.";
      },
    },
    {
      key: "headphones",
      label: "Keep your headphones in",
      preview: () => ({ benefits: ["A quiet crossing"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        adjustStat(tx, "stress", -3);
        return "You watch the lights on the north hill get closer. Sometimes a quiet crossing is the right call.";
      },
    },
  ],
};

const fireAlarm: EventDef = {
  key: "fire_alarm",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 0.6,
  cooldownDays: 120,
  expiresIn: 1,
  when: (s) => isStudent(s) && s.character.homeKey === "fenwick_hall" && s.save.day > 10,
  build: (tx) => {
    const unmet = ["sol", "kofi", "ada", "jonah"].filter((k) => !met(tx.state, k) && npcByKey(tx.state, k));
    const pool = unmet.length ? unmet : ["sol", "kofi", "ada", "jonah"].filter((k) => npcByKey(tx.state, k));
    return pool.length ? { npcId: npc(tx.state, pick(tx.state, pool)).id } : null;
  },
  title: () => "3am, the lawn, everyone in pyjamas",
  body: (s, ev) => {
    const n = ctxNpc(s, ev);
    return `The fire alarm again. Two hundred people on the lawn outside Wexler Hall because someone burnt toast. Next to you, ${n?.firstName} is holding a houseplant ${pronoun(n, { they: "they", she: "she", he: "he" })} apparently rescued before ${pronoun(n, { they: "their", she: "her", he: "his" })} shoes.`;
  },
  npcKey: (s, ev) => ctxNpc(s, ev)?.npcKey ?? null,
  defaultChoice: "sleep",
  choices: [
    {
      key: "chat",
      label: "Ask about the plant",
      preview: () => ({ energy: 4, benefits: ["A new friend, maybe"], risks: ["Tired tomorrow"], certainty: "likely" }),
      resolve: (tx, ev) => {
        const n = ctxNpc(tx.state, ev)!;
        meet(tx, n, "fenwick_hall");
        adjustStat(tx, "energy", -4);
        adjustRelationship(tx, n, { closeness: 6, trust: 3 }, "Stood outside together during the fire alarm");
        remember(tx, n, "shared", `Talked with ${tx.state.character.firstName} on the lawn during the 3am fire alarm.`, 2);
        return `The plant is called Gerald and it's older than ${n.firstName}'s little sister. By the time you're let back in you've swapped numbers and agreed to report the toast person.`;
      },
    },
    {
      key: "sleep",
      label: "Stand there with your eyes closed",
      preview: () => ({ benefits: ["Some sleep, technically"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        adjustStat(tx, "energy", -2);
        return "You doze standing up for forty minutes. A personal record.";
      },
    },
  ],
};

const essayPrize: EventDef = {
  key: "essay_prize",
  rarity: "rare",
  category: "finance",
  importance: "minor",
  trigger: "random",
  weight: 0.4,
  cooldownDays: 250,
  expiresIn: 4,
  when: (s) => isStudent(s) && s.save.day > 45,
  title: () => "$2,000 for 1,500 words",
  body: () =>
    "The Larkhaven Harbour Trust runs an essay prize for students: \"What should this city build next?\" Entries close Friday. Last year's winner bought a car. Last year's winner also wrote about bins.",
  defaultChoice: "skip",
  choices: [
    {
      key: "write",
      label: "Write it this week",
      preview: (s) => ({ hours: 6, energy: 20, benefits: ["$2,000 if you win", "Writing practice"], risks: ["A lost week of evenings"], certainty: certainty(checkChance(s, "writing", 45, -0.15)) }),
      resolve: (tx) => {
        spendHours(tx, 6);
        adjustStat(tx, "energy", -20);
        gainSkill(tx, "writing", 18);
        if (chance(tx.state, checkChance(tx.state, "writing", 45, -0.15))) {
          earn(tx, 2_000_00, "income", "Harbour Trust essay prize");
          addStory(tx, { category: "achievement", title: "Won the Harbour Trust essay prize", body: "1,500 words on what Larkhaven should build next. $2,000.", significance: 2 });
          return "You argued for a night ferry to the islands, with numbers. You win. They print your photo in the Larkhaven Courier next to a seagull.";
        }
        adjustStat(tx, "stress", 4);
        return "You come second to an essay about bins. Again. The judges' note says yours was \"genuinely persuasive\", which doesn't pay rent.";
      },
    },
    {
      key: "skip",
      label: "Not this year",
      preview: () => ({ benefits: ["Your evenings"], risks: [], certainty: "certain" }),
      resolve: () => "You skip it. In March you see the winning essay is about bins.",
    },
  ],
};

// ── Callbacks: the childhood flashback, coming back ──────────────────────────

const brotherTold: EventDef = {
  key: "brother_told",
  category: "life",
  importance: "minor",
  trigger: "random",
  weight: 1.2,
  once: true,
  expiresIn: 3,
  when: (s) => s.character.flags.blamedBrother === true && s.save.day > 100,
  title: () => "Your brother finally told Mum",
  body: () =>
    "Your little brother texts: \"Mum found the floorboard again. Guess what I told her this time.\" A minute later, a voice note from your mum. It's just your full name, said slowly.",
  defaultChoice: "laugh",
  choices: [
    {
      key: "apologise",
      label: "Call him and apologise properly",
      preview: () => ({ hours: 1, benefits: ["Your brother, back on side"], risks: [], certainty: "likely" }),
      resolve: (tx) => {
        spendHours(tx, 1);
        adjustStat(tx, "wellbeing", 6);
        adjustStat(tx, "stress", -3);
        tx.state.character.flags.brotherForgiven = true;
        return "He makes you say it twice. Then he tells you about his girlfriend, which he has never once done before.";
      },
    },
    {
      key: "pay",
      label: "Send him $50 and a sorry",
      unavailable: (s) => (canAfford({ state: s }, 50_00, true) ? null : "You can't spare $50 right now."),
      preview: () => ({ costCents: 50_00, benefits: ["Quick and sincere-ish"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        spend(tx, 50_00, "family", "Sorry money for your brother");
        adjustStat(tx, "wellbeing", 3);
        return "He sends back a thumbs up and a photo of what he bought: a bike lock. \"For your old bike,\" he writes.";
      },
    },
    {
      key: "laugh",
      label: "Call Mum and laugh it off",
      preview: () => ({ benefits: ["Might clear the air"], risks: ["She might not find it funny"], certainty: "uncertain" }),
      resolve: (tx) => {
        if (chance(tx.state, 0.5)) {
          adjustStat(tx, "wellbeing", 4);
          return "She holds out for almost a minute before she laughs. \"Six years,\" she says. \"You let him take that for six years.\"";
        }
        adjustStat(tx, "stress", 5);
        return "She doesn't laugh. \"We'll talk about it at Christmas,\" she says, which is worse than talking about it now.";
      },
    },
  ],
};

const JESS_TITLE: Record<string, string> = {
  promised: "Jess is at the bus station",
  distant: "Jess is in Larkhaven for one night",
  unsaid: "Jess, at 1am",
};
const JESS_BODY: Record<string, string> = {
  promised: "\"Surprise. You haven't visited once, so I came to you.\" Jess is at the Larkhaven bus station with a rucksack and no plan for where to sleep.",
  distant: "Jess messages for the first time since summer: \"Passing through Larkhaven tomorrow night. No pressure.\" There's a lot of no pressure in that message.",
  unsaid: "Jess calls at 1am from a hostel in a country you'd have to look up. There's music behind them. \"Do you ever think about what if you'd come?\"",
};

const jessReturns: EventDef = {
  key: "jess_returns",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 1,
  once: true,
  expiresIn: 2,
  when: (s) => typeof s.character.flags.jess === "string" && s.save.day > 50 && isStudent(s),
  title: (s) => JESS_TITLE[String(s.character.flags.jess)] ?? "Jess",
  body: (s) => JESS_BODY[String(s.character.flags.jess)] ?? "",
  defaultChoice: "not_now",
  choices: [
    {
      key: "make_time",
      label: "Make time for Jess",
      unavailable: (s) => (s.character.flags.jess === "unsaid" || canAfford({ state: s }, 30_00, true) ? null : "You can't afford a night out right now."),
      preview: (s) => (s.character.flags.jess === "unsaid" ? { hours: 1.5, energy: 8, benefits: ["An honest conversation"], risks: ["Tired tomorrow"], certainty: "likely" } : { hours: 4, costCents: 30_00, energy: 12, benefits: ["Your oldest friend"], risks: ["A late night"], certainty: "likely" }),
      resolve: (tx) => {
        const phone = tx.state.character.flags.jess === "unsaid";
        spendHours(tx, phone ? 1.5 : 4);
        if (!phone) spend(tx, 30_00, "social", "Showing Jess around Larkhaven");
        adjustStat(tx, "energy", phone ? -8 : -12);
        adjustStat(tx, "wellbeing", 10);
        adjustStat(tx, "stress", -6);
        tx.state.character.flags.jessClose = true;
        addStory(tx, {
          category: "relationships",
          title: phone ? "Talked to Jess until 3am" : "Jess came to Larkhaven",
          body: phone ? "You told Jess the truth about nearly saying yes. They said they knew." : "You showed Jess the harbour, the bad dining hall and the good chip shop. It felt like home for a night.",
          significance: 2,
        });
        return phone
          ? "You tell Jess you nearly said yes. Jess says they knew, and that it's fine, and then you talk until the hostel's music stops."
          : "You take Jess to the harbour and the chip shop by the ferry. They sleep on your floor and steal your good hoodie. Worth it.";
      },
    },
    {
      key: "not_now",
      label: "Say it's a bad week",
      preview: () => ({ benefits: ["Your time back"], risks: ["Jess might stop asking"], certainty: "certain" }),
      resolve: (tx) => {
        adjustStat(tx, "wellbeing", -5);
        tx.state.character.flags.jessFaded = true;
        return "Jess says it's fine, honestly. The next message comes in March, and it's a photo of someone else's graduation.";
      },
    },
  ],
};

export const EVENTS: readonly EventDef[] = [
  orientation,
  clubFair,
  floorMeeting,
  roommateFriction,
  midterms,
  theoStruggling,
  marenBurnout,
  jonahOffer,
  careerFair,
  declareMajorEvent,
  interview,
  jobOffer,
  returnOffer,
  sprintPlanning,
  graduation,
  housing,
  familyCall,
  laptop,
  nightOut,
  hackathon,
  clubElection,
  burnout,
  birthday,
  incident,
  clientPushback,
  recruiter,
  weekendTrip,
  lostWallet,
  pitchNight,
  wrongChat,
  slideError,
  viralPost,
  gullChick,
  leakedExam,
  lastFerry,
  fireAlarm,
  essayPrize,
  brotherTold,
  jessReturns,
  // Last, so condition events above keep their firing order.
  ...DIRECTION_EVENTS,
  ...WILD_EVENTS,
];

export const EVENT_BY_KEY = Object.fromEntries(EVENTS.map((e) => [e.key, e])) as Record<string, EventDef>;

