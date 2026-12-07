import { FULL_ACCESS, type Access } from "./access";
import { BACKGROUND_BY_KEY, INTEREST_BY_KEY } from "@/content/skills";
import { GOAL_BY_KEY } from "@/content/achievements";
import { MAJOR_BY_KEY } from "@/content/academics";
import { DIRECTION_BY_KEY } from "@/content/directions";
import { CREDIT_LIMIT_CENTS } from "@/content/careers";
import { universityFlags, universityOffers, type UniversityType } from "@/content/universities";
import { CHILDHOOD, childhoodOptions, type ChildhoodChoices } from "@/content/childhood";
import { earn } from "./finance";
import { snapshotData } from "./clock";
import { chargeTermFees, newEnrollment } from "./education";
import { triggerEvents } from "./events";
import { createNpcs } from "./npcs";
import { rollFortune } from "@/content/fortunes";
import { seededFloat } from "./rng";
import { makeTx, xpForLevel } from "./state";
import { originSentence } from "./identity";
import { addStory } from "./story";
import { YEAR_DAYS } from "./time";
import type { CharacterIdentity, EngineContext, GameState, Pronouns, SkillKey, Traits } from "./types";

export interface NewLifeInput {
  firstName: string;
  lastName: string;
  pronouns: Pronouns;
  background: string;
  interests: string[];
  /** -2..2 nudges for each trait */
  tendencies: Partial<Record<keyof Traits, number>>;
  intendedMajor: string | null;
  goals: string[];
  /** starting career aspiration (content/directions.ts); changeable later, unlocks its scenarios */
  direction?: string | null;
  /** which of the three offers generated from `seed` the player accepted */
  university?: { seed: string; type: UniversityType };
  /** answers to the childhood flashback; each nudges traits and starting skills */
  childhood?: ChildhoodChoices;
  /** nationality, cultural background and hometown; validated by the server, story only */
  identity?: CharacterIdentity | null;
}

const ALL_SKILLS: SkillKey[] = ["programming", "analysis", "writing", "communication", "leadership", "business", "creativity", "fitness"];

const FIRST_TERM: Record<string, string[]> = {
  cs: ["cs101", "math110", "writ100", "econ101"],
  business: ["econ101", "bus110", "writ100", "math110"],
  psychology: ["psy101", "writ100", "bio110", "econ101"],
  biology: ["bio110", "math110", "writ100", "psy101"],
  media: ["art120", "writ100", "cs101", "psy101"],
  undecided: ["writ100", "econ101", "psy101", "cs101"],
};

/** A career direction fills in the intended major and interests the player didn't choose themselves. */
function withDirection(input: NewLifeInput): NewLifeInput {
  const d = input.direction ? DIRECTION_BY_KEY[input.direction] : undefined;
  if (!d) return input;
  return { ...input, intendedMajor: input.intendedMajor ?? d.major, interests: input.interests.length ? input.interests : d.interests.slice(0, 3) };
}

export function validateNewLife(input: NewLifeInput, access: Access = FULL_ACCESS): string[] {
  const errors: string[] = [];
  if (!input.firstName.trim() || input.firstName.length > 40) errors.push("First name must be 1 to 40 characters.");
  if (!input.lastName.trim() || input.lastName.length > 40) errors.push("Last name must be 1 to 40 characters.");
  if (!BACKGROUND_BY_KEY[input.background]) errors.push("Choose a background.");
  else if (BACKGROUND_BY_KEY[input.background]!.premium && !access.fullGame) errors.push("That background is part of the full game.");
  if (input.interests.length > 3) errors.push("Pick up to three interests.");
  if (input.direction && !DIRECTION_BY_KEY[input.direction]) errors.push("Unknown career direction.");
  if (input.interests.some((i) => !INTEREST_BY_KEY[i])) errors.push("Unknown interest.");
  if (input.intendedMajor && !MAJOR_BY_KEY[input.intendedMajor]) errors.push("Unknown major.");
  if (input.goals.length > 2 || input.goals.some((g) => !GOAL_BY_KEY[g])) errors.push("Pick up to two goals.");
  for (const m of CHILDHOOD) {
    const answer = input.childhood?.[m.key];
    if (answer !== undefined && !m.options.some((o) => o.key === answer)) errors.push("Unknown childhood answer.");
  }
  for (const v of Object.values(input.tendencies)) if (typeof v !== "number" || v < -2 || v > 2) errors.push("Tendencies must be between -2 and 2.");
  return errors;
}

export function createNewLife(saveId: string, seed: string, raw: NewLifeInput, ctx: EngineContext): GameState {
  const input = withDirection(raw);
  const bg = BACKGROUND_BY_KEY[input.background]!;
  const past = childhoodOptions(input.childhood);
  const nudge = (k: keyof Traits) => Math.max(-2, Math.min(2, (input.tendencies[k] ?? 0) + past.reduce((sum, p) => sum + (p.option.traits[k] ?? 0), 0)));
  const pastSkill = (k: SkillKey) => past.reduce((sum, p) => sum + (p.option.skills[k] ?? 0), 0);
  const t = (k: keyof Traits) => Math.max(10, Math.min(90, 50 + nudge(k) * 15 + Math.round((seededFloat(seed, k.length) - 0.5) * 10)));
  const traits: Traits = { openness: t("openness"), conscientiousness: t("conscientiousness"), extraversion: t("extraversion"), agreeableness: t("agreeableness"), resilience: t("resilience") };
  const birthOffset = 20 + Math.floor(seededFloat(seed, 999) * 300);
  const educationId = ctx.newId();
  // Offers are regenerated from their seed, so the client only names a type and can't invent a school.
  const offers = universityOffers(input.university?.seed ?? seed);
  const uni = offers.find((o) => o.type === input.university?.type) ?? offers[0]!;

  const state: GameState = {
    save: { id: saveId, seed, rngCounter: 0, version: 0, day: 0, hour: 8, status: "active" },
    character: {
      id: ctx.newId(),
      saveId,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      pronouns: input.pronouns,
      background: bg.key,
      birthDay: -18 * YEAR_DAYS - birthOffset,
      traits,
      energy: 85,
      wellbeing: 62,
      stress: 18,
      locationKey: "fenwick_hall",
      homeKey: "fenwick_hall",
      flags: { intendedMajor: input.intendedMajor ?? "", ...(input.direction ? { careerDirection: input.direction } : {}), ...universityFlags(uni), ...Object.assign({}, ...past.map((p) => p.option.flags ?? {})) },
      identity: input.identity ?? null,
    },
    skills: ALL_SKILLS.map((k) => {
      const interested = input.interests.some((i) => INTEREST_BY_KEY[i]?.skills.includes(k));
      const base = xpForLevel(8 + (bg.skillBonus[k] ?? 0) + (interested ? 8 : 0) + pastSkill(k));
      return { id: ctx.newId(), saveId, skillKey: k, xp: Math.round(base) };
    }),
    interests: input.interests.map((k) => ({ id: ctx.newId(), saveId, interestKey: k })),
    npcs: createNpcs(saveId, ctx),
    relationships: [],
    memories: [],
    relationshipChanges: [],
    education: [
      { id: educationId, saveId, institutionKey: `${uni.type}:${uni.shortName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, majorKey: null, status: "enrolled", startDay: 0, endDay: null, creditsEarned: 0, creditsAttempted: 0, gradePoints: 0, termsCompleted: 0, honors: null },
    ],
    enrollments: [],
    careers: [],
    applications: [],
    accounts: [
      { id: ctx.newId(), saveId, kind: "checking", name: "Checking", balanceCents: 0, limitCents: null },
      { id: ctx.newId(), saveId, kind: "savings", name: "Savings", balanceCents: 0, limitCents: null },
      { id: ctx.newId(), saveId, kind: "credit", name: "Credit card", balanceCents: 0, limitCents: CREDIT_LIMIT_CENTS },
      { id: ctx.newId(), saveId, kind: "student_loan", name: "Student loan", balanceCents: 0, limitCents: null },
    ],
    transactions: [],
    events: [],
    goals: input.goals.map((g) => ({ id: ctx.newId(), saveId, goalKey: g, status: "active" as const, createdDay: 0, completedDay: null })),
    achievements: [],
    story: [],
    posts: [],
    reactions: [],
    messages: [],
    clubs: [],
    snapshots: [],
    log: [],
  };

  const tx = makeTx(state, ctx);
  // Opening balance is recorded like any other money movement.
  state.accounts[0]!.balanceCents = bg.startingCheckingCents;
  state.transactions.push({ id: ctx.newId(), saveId, accountId: state.accounts[0]!.id, day: 0, amountCents: bg.startingCheckingCents, category: "opening", description: "Savings you arrived with", balanceAfterCents: bg.startingCheckingCents });
  chargeTermFees(tx, 0);
  for (const p of past) if (p.option.savingsCents) earn(tx, p.option.savingsCents, "opening", "Saved from your weekend job");

  for (const key of FIRST_TERM[input.intendedMajor ?? "undecided"] ?? FIRST_TERM.undecided!) {
    state.enrollments.push(newEnrollment(tx, educationId, key, 0));
  }

  // People you know from day one.
  const theo = state.npcs.find((n) => n.npcKey === "theo")!;
  const maren = state.npcs.find((n) => n.npcKey === "maren")!;
  state.relationships.push(
    { id: ctx.newId(), saveId, npcId: theo.id, metDay: 0, closeness: 8, trust: 25, romance: 0, status: "acquaintance", roles: ["roommate"], lastInteractionDay: 0, flags: { livingTogether: true } },
    { id: ctx.newId(), saveId, npcId: maren.id, metDay: 0, closeness: 4, trust: 20, romance: 0, status: "acquaintance", roles: ["neighbour"], lastInteractionDay: 0, flags: {} },
  );
  state.memories.push({ id: ctx.newId(), saveId, npcId: theo.id, day: 0, kind: "first_meeting", summary: `Moved into room 4B with ${state.character.firstName}.`, weight: 3 });

  // Childhood answers become the first pages of My Story, dated at the age they happened.
  for (const { moment, option } of past) {
    const day = moment.key === "summer" ? -30 : state.character.birthDay + moment.age * YEAR_DAYS + 150;
    state.story.push({ id: ctx.newId(), saveId, day, age: Math.floor((day - state.character.birthDay) / YEAR_DAYS), category: "life", title: moment.title, body: option.memory, significance: 2, npcId: null });
  }
  addStory(tx, {
    category: "education",
    title: `Started at ${uni.name}`,
    body: [originSentence(state.character), `Moved into Wexler Hall, room 4B, with a roommate named Theo Okafor.`].filter(Boolean).join(" "),
    significance: 3,
  });
  const fortune = rollFortune(tx);
  // An ordinary start is the absence of a twist, not a moment worth a line in your story.
  if (fortune.key !== "ordinary") addStory(tx, { category: "life", title: fortune.title, body: fortune.body, significance: fortune.rarity === "common" ? 1 : fortune.rarity === "rare" ? 2 : 3 });
  state.snapshots.push({ id: ctx.newId(), saveId, day: 0, kind: "year_start", data: snapshotData(tx) });
  triggerEvents(tx);
  return state;
}
