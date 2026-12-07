import type { UniversityType } from "./universities";

/**
 * A career direction is the player's starting aspiration, not a commitment. It picks a
 * sensible first-term timetable, seeds interests, suggests a school, and decides which
 * direction-specific scenarios can happen. It can be changed at any time in Career.
 *
 * `playable` is honest about the job market: every direction now has careers you can hold,
 * from a student job in your first term to a graduate role. Keep it false (with a `note`)
 * for any new direction added before its careers exist.
 */
export interface DirectionDef {
  key: string;
  name: string;
  blurb: string;
  /** major used for the first-term timetable and recommendations; null = undecided */
  major: string | null;
  interests: string[];
  school: UniversityType;
  playable: boolean;
  /** career tracks whose openings are listed first for this direction */
  tracks: string[];
  /** shown when careers in this direction aren't playable yet */
  note?: string;
}

export const DIRECTIONS: readonly DirectionDef[] = [
  { key: "technology", name: "Technology", blurb: "Build software", major: "cs", interests: ["technology"], school: "tech", playable: true, tracks: ["software", "research"] },
  { key: "business", name: "Business", blurb: "Clients, deals, startups", major: "business", interests: ["startups", "finance"], school: "private", playable: true, tracks: ["consulting"] },
  { key: "research", name: "Science", blurb: "Labs and discoveries", major: "biology", interests: ["science"], school: "public", playable: true, tracks: ["research", "care"] },
  { key: "healthcare", name: "Healthcare", blurb: "The road to medicine", major: "biology", interests: ["science", "community"], school: "public", playable: true, tracks: ["care_shift", "care", "research"] },
  { key: "creative", name: "Arts & creative", blurb: "Make things people love", major: "media", interests: ["film", "music"], school: "public", playable: true, tracks: ["freelance", "creative"] },
  { key: "media", name: "Media", blurb: "Stories and audiences", major: "media", interests: ["writing", "film"], school: "public", playable: true, tracks: ["freelance", "creative"] },
  { key: "people", name: "Teaching & service", blurb: "Work that helps people", major: "psychology", interests: ["community"], school: "public", playable: true, tracks: ["teach_shift", "teaching"] },
  { key: "law", name: "Law & government", blurb: "Arguments and rules", major: null, interests: ["writing", "community"], school: "private", playable: true, tracks: ["law_clinic", "legal"] },
  { key: "undecided", name: "Undecided", blurb: "Discover it as you go", major: null, interests: [], school: "public", playable: true, tracks: [] },
];

export const DIRECTION_BY_KEY = Object.fromEntries(DIRECTIONS.map((d) => [d.key, d])) as Record<string, DirectionDef>;

/** Lightweight personality picks, each a nudge to the underlying traits (-2..2). */
export const PERSONALITY = [
  { key: "ambitious", name: "Ambitious", traits: { conscientiousness: 2 } },
  { key: "curious", name: "Curious", traits: { openness: 2 } },
  { key: "social", name: "Social", traits: { extraversion: 2 } },
  { key: "independent", name: "Independent", traits: { extraversion: -1, resilience: 1 } },
  { key: "creative", name: "Creative", traits: { openness: 1, conscientiousness: -1 } },
  { key: "balanced", name: "Balanced", traits: { resilience: 2 } },
] as const;

export type TraitNudges = Partial<Record<"openness" | "conscientiousness" | "extraversion" | "agreeableness" | "resilience", number>>;

export function personalityTendencies(keys: readonly string[]): TraitNudges {
  const out: TraitNudges = {};
  for (const k of keys) {
    const p = PERSONALITY.find((x) => x.key === k);
    if (!p) continue;
    for (const [t, v] of Object.entries(p.traits) as [keyof TraitNudges, number][]) out[t] = Math.max(-2, Math.min(2, (out[t] ?? 0) + v));
  }
  return out;
}
