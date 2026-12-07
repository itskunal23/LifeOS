import type { SkillKey } from "@/game-engine/types";

export interface ClubDef {
  key: string;
  name: string;
  tagline: string;
  description: string;
  day: number; // weekday of the regular meeting
  hour: number;
  durationHours: number;
  locationKey: string;
  skills: SkillKey[];
  leadNpcKey: string;
  memberNpcKeys: string[];
  duesCents: number; // per term
  interests: string[];
}

export const CLUBS: readonly ClubDef[] = [
  {
    key: "founders_guild",
    name: "Founders' Guild",
    tagline: "Ideas, pitches and pizza.",
    description: "Students who want to start something. Weekly pitch practice, alumni founders on Wednesdays, a demo night at Foundry Nine each term.",
    day: 2,
    hour: 19,
    durationHours: 2,
    locationKey: "foundry_nine",
    skills: ["business", "leadership"],
    leadNpcKey: "jonah",
    memberNpcKeys: ["jonah", "kofi"],
    duesCents: 20_00,
    interests: ["startups", "finance"],
  },
  {
    key: "robotics_code",
    name: "Robotics & Code Club",
    tagline: "We build things that move. Sometimes on purpose.",
    description: "Build nights on Tuesdays in the library makerspace. Competes in the regional robotics league each spring.",
    day: 1,
    hour: 18,
    durationHours: 2.5,
    locationKey: "penhallow_library",
    skills: ["programming", "analysis"],
    leadNpcKey: "ada",
    memberNpcKeys: ["ada", "theo"],
    duesCents: 30_00,
    interests: ["technology", "games", "science"],
  },
  {
    key: "rowing",
    name: "Rowing Club",
    tagline: "Early mornings. Cold water. No regrets.",
    description: "Open-weight novice squad. Saturday water sessions plus whatever land training you can stand.",
    day: 5,
    hour: 8,
    durationHours: 3,
    locationKey: "ridgeline_rec",
    skills: ["fitness", "leadership"],
    leadNpcKey: "kofi",
    memberNpcKeys: ["kofi"],
    duesCents: 60_00,
    interests: ["sports"],
  },
  {
    key: "clarion",
    name: "The Clarion",
    tagline: "The student paper since 1952.",
    description: "Pitch meetings Thursday afternoons. Reporting, opinion, photography and an argument about the comma every week.",
    day: 3,
    hour: 17,
    durationHours: 1.5,
    locationKey: "quad",
    skills: ["writing", "communication"],
    leadNpcKey: "sol",
    memberNpcKeys: ["sol", "nadia"],
    duesCents: 0,
    interests: ["writing", "film"],
  },
  {
    key: "night_shift",
    name: "Night Shift Collective",
    tagline: "Music, film and other late-night projects.",
    description: "Musicians, filmmakers and people who just like being in the room. Friday sessions at The Lantern before doors open.",
    day: 4,
    hour: 19,
    durationHours: 2.5,
    locationKey: "the_lantern",
    skills: ["creativity", "communication"],
    leadNpcKey: "sol",
    memberNpcKeys: ["sol", "theo"],
    duesCents: 15_00,
    interests: ["music", "film"],
  },
  {
    key: "brookside_tutors",
    name: "Brookside Tutors",
    tagline: "An hour a week that matters to someone.",
    description: "Volunteer tutoring at Brookside Middle School's homework club every Wednesday afternoon.",
    day: 2,
    hour: 15.5,
    durationHours: 2,
    locationKey: "brookside_school",
    skills: ["communication", "leadership"],
    leadNpcKey: "nadia",
    memberNpcKeys: ["nadia", "maren"],
    duesCents: 0,
    interests: ["community"],
  },
];

export const CLUB_BY_KEY = Object.fromEntries(CLUBS.map((c) => [c.key, c])) as Record<string, ClubDef>;
export const MAX_ACTIVE_CLUBS = 3;
