import type { SkillKey, TraitKey } from "@/game-engine/types";

export interface SkillDef {
  key: SkillKey;
  name: string;
  description: string;
}

export const SKILLS: readonly SkillDef[] = [
  { key: "programming", name: "Programming", description: "Writing, reading and fixing code." },
  { key: "analysis", name: "Analysis", description: "Breaking problems down, working with numbers and evidence." },
  { key: "writing", name: "Writing", description: "Saying something clearly on the page." },
  { key: "communication", name: "Communication", description: "Listening, explaining and reading a room." },
  { key: "leadership", name: "Leadership", description: "Getting a group to move in one direction." },
  { key: "business", name: "Business sense", description: "Knowing how money, markets and customers behave." },
  { key: "creativity", name: "Creativity", description: "Making things that didn't exist yesterday." },
  { key: "fitness", name: "Fitness", description: "Strength, stamina and a body that keeps up." },
];

export const SKILL_BY_KEY = Object.fromEntries(SKILLS.map((s) => [s.key, s])) as Record<SkillKey, SkillDef>;

export interface TraitDef {
  key: TraitKey;
  name: string;
  low: string;
  high: string;
}

export const TRAITS: readonly TraitDef[] = [
  { key: "openness", name: "Curiosity", low: "Grounded", high: "Curious" },
  { key: "conscientiousness", name: "Discipline", low: "Spontaneous", high: "Disciplined" },
  { key: "extraversion", name: "Sociability", low: "Reserved", high: "Outgoing" },
  { key: "agreeableness", name: "Warmth", low: "Blunt", high: "Warm" },
  { key: "resilience", name: "Composure", low: "Sensitive", high: "Steady" },
];

export interface InterestDef {
  key: string;
  name: string;
  skills: SkillKey[];
}

export const INTERESTS: readonly InterestDef[] = [
  { key: "technology", name: "Technology", skills: ["programming", "analysis"] },
  { key: "games", name: "Games", skills: ["programming", "creativity"] },
  { key: "startups", name: "Startups", skills: ["business", "leadership"] },
  { key: "music", name: "Music", skills: ["creativity"] },
  { key: "sports", name: "Sports", skills: ["fitness", "leadership"] },
  { key: "science", name: "Science", skills: ["analysis"] },
  { key: "writing", name: "Writing", skills: ["writing", "creativity"] },
  { key: "film", name: "Film & photography", skills: ["creativity"] },
  { key: "finance", name: "Money & markets", skills: ["business", "analysis"] },
  { key: "community", name: "Community work", skills: ["communication", "leadership"] },
];

export const INTEREST_BY_KEY = Object.fromEntries(INTERESTS.map((i) => [i.key, i])) as Record<string, InterestDef>;

export interface BackgroundDef {
  key: string;
  name: string;
  summary: string;
  startingCheckingCents: number;
  monthlyAllowanceCents: number;
  scholarshipPerTermCents: number;
  /** starting skill levels added on top of the base */
  skillBonus: Partial<Record<SkillKey, number>>;
  /** Part of the full game. */
  premium?: boolean;
}

export const TUITION_PER_TERM_CENTS = 7_200_00;
export const HOUSING_PER_TERM_CENTS = 3_150_00;

export const BACKGROUNDS: readonly BackgroundDef[] = [
  {
    key: "first_gen",
    name: "First in the family",
    summary: "Nobody at home has done this before. A merit scholarship covers half your tuition; the rest is on you.",
    startingCheckingCents: 900_00,
    monthlyAllowanceCents: 0,
    scholarshipPerTermCents: 4_700_00,
    skillBonus: { writing: 6, communication: 4 },
  },
  {
    key: "supported",
    name: "Family behind you",
    summary: "Your parents send a monthly allowance and expect regular calls. Loans still cover tuition.",
    startingCheckingCents: 1_600_00,
    monthlyAllowanceCents: 350_00,
    scholarshipPerTermCents: 0,
    skillBonus: { analysis: 4, business: 4 },
  },
  {
    key: "working",
    name: "Paid your own way",
    summary: "Two summers of jobs left you with savings, scuffed sneakers and a strong work ethic.",
    startingCheckingCents: 2_400_00,
    monthlyAllowanceCents: 0,
    scholarshipPerTermCents: 1_500_00,
    skillBonus: { communication: 6, fitness: 5 },
  },
  {
    key: "family_business",
    name: "Grew up behind the counter",
    summary: "Your family runs a hardware shop in a small town up the coast. You can read a balance sheet and talk to anyone, and they need you home some weekends.",
    startingCheckingCents: 1_300_00,
    monthlyAllowanceCents: 150_00,
    scholarshipPerTermCents: 900_00,
    skillBonus: { business: 7, communication: 5 },
    premium: true,
  },
  {
    key: "from_abroad",
    name: "Moved here alone",
    summary: "You crossed an ocean for this place. Everything is new, nobody knows your name, and your savings have to stretch.",
    startingCheckingCents: 3_100_00,
    monthlyAllowanceCents: 0,
    scholarshipPerTermCents: 2_000_00,
    skillBonus: { analysis: 5, writing: 4, creativity: 3 },
    premium: true,
  },
  {
    key: "late_bloomer",
    name: "Nearly didn't come",
    summary: "Your grades were patchy and you got in off the waitlist. You make things, you notice people, and you have something to prove.",
    startingCheckingCents: 700_00,
    monthlyAllowanceCents: 100_00,
    scholarshipPerTermCents: 3_200_00,
    skillBonus: { creativity: 8, programming: 3 },
    premium: true,
  },
];

export const BACKGROUND_BY_KEY = Object.fromEntries(BACKGROUNDS.map((b) => [b.key, b])) as Record<string, BackgroundDef>;
