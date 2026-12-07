import type { CareerKind, SkillKey } from "@/game-engine/types";

export type Requirement =
  | { kind: "skill"; key: SkillKey; min: number }
  | { kind: "gpa"; min: number }
  | { kind: "terms"; min: number }
  | { kind: "degree" }
  | { kind: "student" }
  | { kind: "course"; key: string }
  | { kind: "relationship"; npcKey: string; min: number }
  | { kind: "experience"; trackKey: string };

export interface WorkFocusDef {
  key: string;
  label: string;
  description: string;
  skill: SkillKey;
  secondary?: SkillKey;
  metric: string;
  hours: number;
  energy: number;
  stress: number;
}

export type Mechanic = "sprint" | "engagement" | "shift" | "research";

export interface LevelDef {
  level: number;
  title: string;
  annualCents: number;
  /** minimum days at the previous level before promotion is considered */
  minDays: number;
  minPerformance: number;
  skill?: { key: SkillKey; min: number };
}

export interface TrackDef {
  key: string;
  name: string;
  family: string;
  mechanic: Mechanic;
  summary: string;
  metrics: { key: string; label: string }[];
  focuses: WorkFocusDef[];
  levels: LevelDef[];
}

export const TRACKS: readonly TrackDef[] = [
  {
    key: "software",
    name: "Software engineering",
    family: "technology",
    mechanic: "sprint",
    summary:
      "Work in two-week sprints. You commit to an amount of work at the start of each sprint; what you actually deliver against that commitment, how reliable your code is and how much you lift the team decide your reviews.",
    metrics: [
      { key: "delivery", label: "Delivery" },
      { key: "quality", label: "Code quality" },
      { key: "collaboration", label: "Collaboration" },
      { key: "impact", label: "Technical impact" },
    ],
    focuses: [
      { key: "ship", label: "Ship features", description: "Heads-down building. Moves sprint work forward fastest.", skill: "programming", metric: "delivery", hours: 8, energy: 30, stress: 6 },
      { key: "fix", label: "Hunt bugs", description: "Chase down defects and flaky tests. Slow, but the codebase thanks you.", skill: "analysis", secondary: "programming", metric: "quality", hours: 8, energy: 28, stress: 5 },
      { key: "review", label: "Review & pair", description: "Review teammates' code and pair on hard problems.", skill: "communication", secondary: "programming", metric: "collaboration", hours: 8, energy: 24, stress: 3 },
      { key: "design", label: "Write a design doc", description: "Think through a system before anyone builds it. Slow burn, big payoff.", skill: "writing", secondary: "analysis", metric: "impact", hours: 8, energy: 26, stress: 4 },
    ],
    levels: [
      { level: 0, title: "Software Engineering Intern", annualCents: 0, minDays: 0, minPerformance: 0 },
      { level: 1, title: "Junior Software Engineer", annualCents: 84_000_00, minDays: 0, minPerformance: 0 },
      { level: 2, title: "Software Engineer", annualCents: 104_000_00, minDays: 300, minPerformance: 62, skill: { key: "programming", min: 60 } },
      { level: 3, title: "Senior Software Engineer", annualCents: 136_000_00, minDays: 540, minPerformance: 70, skill: { key: "programming", min: 72 } },
      { level: 4, title: "Staff Engineer", annualCents: 172_000_00, minDays: 720, minPerformance: 78, skill: { key: "leadership", min: 55 } },
    ],
  },
  {
    key: "consulting",
    name: "Strategy & operations",
    family: "business",
    mechanic: "engagement",
    summary:
      "Work on one client engagement at a time, each with a fixed deadline. Analysis rigour, the quality of what you deliver and how much the client trusts you decide whether they're happy, and how your reviews go.",
    metrics: [
      { key: "rigor", label: "Analytical rigour" },
      { key: "output", label: "Deliverables" },
      { key: "client", label: "Client trust" },
      { key: "pipeline", label: "New business" },
    ],
    focuses: [
      { key: "model", label: "Build the model", description: "Spreadsheets, data and the numbers behind the recommendation.", skill: "analysis", secondary: "business", metric: "rigor", hours: 9, energy: 30, stress: 7 },
      { key: "deck", label: "Draft the deck", description: "Turn the analysis into a story the client can act on.", skill: "writing", secondary: "creativity", metric: "output", hours: 9, energy: 28, stress: 6 },
      { key: "workshop", label: "Run a client workshop", description: "Get in the room with the client. Listen more than you talk.", skill: "communication", secondary: "leadership", metric: "client", hours: 8, energy: 32, stress: 5 },
      { key: "develop", label: "Business development", description: "Help a partner scope the next engagement.", skill: "business", secondary: "communication", metric: "pipeline", hours: 8, energy: 24, stress: 4 },
    ],
    levels: [
      { level: 0, title: "Summer Analyst", annualCents: 0, minDays: 0, minPerformance: 0 },
      { level: 1, title: "Business Analyst", annualCents: 82_000_00, minDays: 0, minPerformance: 0 },
      { level: 2, title: "Senior Analyst", annualCents: 98_000_00, minDays: 300, minPerformance: 64, skill: { key: "analysis", min: 62 } },
      { level: 3, title: "Associate", annualCents: 124_000_00, minDays: 540, minPerformance: 72, skill: { key: "communication", min: 68 } },
      { level: 4, title: "Engagement Manager", annualCents: 158_000_00, minDays: 720, minPerformance: 80, skill: { key: "leadership", min: 60 } },
    ],
  },
  {
    key: "service",
    name: "Hospitality",
    family: "service",
    mechanic: "shift",
    summary: "Hourly shifts behind the counter. Reliable money, regulars who know your name and a crash course in staying calm.",
    metrics: [{ key: "reliability", label: "Reliability" }],
    focuses: [
      { key: "shift", label: "Work a shift", description: "Four hours on the bar.", skill: "communication", metric: "reliability", hours: 4, energy: 22, stress: 3 },
    ],
    levels: [
      { level: 0, title: "Barista", annualCents: 0, minDays: 0, minPerformance: 0 },
      { level: 1, title: "Shift Lead", annualCents: 0, minDays: 112, minPerformance: 70 },
    ],
  },
  {
    key: "research",
    name: "Research",
    family: "technology",
    mechanic: "research",
    summary: "Paid hours in a university lab. Slow progress, real problems, and a professor who writes recommendation letters.",
    metrics: [{ key: "findings", label: "Research progress" }],
    focuses: [
      { key: "lab", label: "Lab hours", description: "Three hours on the lab's current project.", skill: "programming", secondary: "analysis", metric: "findings", hours: 3, energy: 18, stress: 2 },
    ],
    levels: [{ level: 0, title: "Undergraduate Research Assistant", annualCents: 0, minDays: 0, minPerformance: 0 }],
  },
];

export const TRACK_BY_KEY = Object.fromEntries(TRACKS.map((t) => [t.key, t])) as Record<string, TrackDef>;

export type ApplicationWindow = "student_anytime" | "internship_season" | "graduate";

export interface PositionDef {
  key: string;
  orgKey: string;
  trackKey: string;
  kind: CareerKind;
  level: number;
  title: string;
  payCents: number; // hourly for part-time, weekly for internships, annual for full-time
  window: ApplicationWindow;
  requirements: Requirement[];
  /** skills weighed when scoring an application */
  scoring: Partial<Record<SkillKey, number>>;
  /** score needed (0..100) for an interview; offers depend on the interview */
  bar: number;
  managerNpcKey: string | null;
  contactNpcKeys: string[];
  description: string;
}

export const POSITIONS: readonly PositionDef[] = [
  {
    key: "grindstone_barista",
    orgKey: "grindstone",
    trackKey: "service",
    kind: "part_time",
    level: 0,
    title: "Barista",
    payCents: 16_50,
    window: "student_anytime",
    requirements: [{ kind: "student" }],
    scoring: { communication: 1 },
    bar: 0,
    managerNpcKey: "luca",
    contactNpcKeys: ["luca"],
    description: "Flexible campus shifts, scheduled around your classes. $16.50 an hour plus tips.",
  },
  {
    key: "brandt_ra",
    orgKey: "ashgrove",
    trackKey: "research",
    kind: "part_time",
    level: 0,
    title: "Undergraduate Research Assistant",
    payCents: 19_00,
    window: "student_anytime",
    requirements: [{ kind: "student" }, { kind: "course", key: "cs101" }, { kind: "skill", key: "programming", min: 28 }, { kind: "relationship", npcKey: "brandt", min: 20 }],
    scoring: { programming: 0.6, analysis: 0.4 },
    bar: 35,
    managerNpcKey: "brandt",
    contactNpcKeys: ["brandt", "ada"],
    description: "Paid lab hours in Prof. Brandt's robotics group. Counts as real experience on applications.",
  },
  {
    key: "lumen_swe_intern",
    orgKey: "lumen",
    trackKey: "software",
    kind: "internship",
    level: 0,
    title: "Software Engineering Intern",
    payCents: 1_150_00,
    window: "internship_season",
    requirements: [{ kind: "student" }, { kind: "terms", min: 1 }, { kind: "skill", key: "programming", min: 32 }, { kind: "gpa", min: 3.0 }],
    scoring: { programming: 0.55, analysis: 0.25, communication: 0.2 },
    bar: 62,
    managerNpcKey: "hana",
    contactNpcKeys: ["hana", "ada"],
    description: "Twelve weeks on Lumen's platform team, May to August. Real code in production. Strong interns get return offers.",
  },
  {
    key: "kestrel_game_intern",
    orgKey: "kestrel",
    trackKey: "software",
    kind: "internship",
    level: 0,
    title: "Gameplay Programming Intern",
    payCents: 920_00,
    window: "internship_season",
    requirements: [{ kind: "student" }, { kind: "terms", min: 1 }, { kind: "skill", key: "programming", min: 26 }, { kind: "skill", key: "creativity", min: 28 }],
    scoring: { programming: 0.45, creativity: 0.4, communication: 0.15 },
    bar: 58,
    managerNpcKey: null,
    contactNpcKeys: ["theo"],
    description: "A summer building gameplay systems at an independent studio. Small team, big responsibility, crunch-free (they promise).",
  },
  {
    key: "fernbank_growth_intern",
    orgKey: "fernbank",
    trackKey: "consulting",
    kind: "internship",
    level: 0,
    title: "Growth & Operations Intern",
    payCents: 760_00,
    window: "internship_season",
    requirements: [{ kind: "student" }, { kind: "terms", min: 1 }, { kind: "skill", key: "business", min: 22 }, { kind: "skill", key: "communication", min: 26 }],
    scoring: { business: 0.4, communication: 0.35, analysis: 0.25 },
    bar: 52,
    managerNpcKey: "desmond",
    contactNpcKeys: ["desmond", "jonah"],
    description: "Work directly with Fernbank's founder on customer projects across the valley's farms. You will get mud on your shoes.",
  },
  {
    key: "harrow_analyst_intern",
    orgKey: "harrow_vale",
    trackKey: "consulting",
    kind: "internship",
    level: 0,
    title: "Summer Analyst",
    payCents: 1_200_00,
    window: "internship_season",
    requirements: [{ kind: "student" }, { kind: "terms", min: 3 }, { kind: "skill", key: "analysis", min: 34 }, { kind: "skill", key: "communication", min: 32 }, { kind: "gpa", min: 3.3 }],
    scoring: { analysis: 0.45, communication: 0.3, business: 0.25 },
    bar: 64,
    managerNpcKey: "vivian",
    contactNpcKeys: ["vivian", "kofi"],
    description: "A real client engagement from week one. Demanding and well paid; most full-time analysts start here.",
  },
  {
    key: "lumen_junior_swe",
    orgKey: "lumen",
    trackKey: "software",
    kind: "full_time",
    level: 1,
    title: "Junior Software Engineer",
    payCents: 84_000_00,
    window: "graduate",
    requirements: [{ kind: "degree" }, { kind: "skill", key: "programming", min: 48 }, { kind: "skill", key: "analysis", min: 38 }],
    scoring: { programming: 0.5, analysis: 0.3, communication: 0.2 },
    bar: 74,
    managerNpcKey: "hana",
    contactNpcKeys: ["hana", "ada"],
    description: "Join Lumen's platform group as a junior engineer. Mentorship, on-call after six months, a well-trodden promotion path.",
  },
  {
    key: "kestrel_junior_programmer",
    orgKey: "kestrel",
    trackKey: "software",
    kind: "full_time",
    level: 1,
    title: "Junior Gameplay Programmer",
    payCents: 72_000_00,
    window: "graduate",
    requirements: [{ kind: "degree" }, { kind: "skill", key: "programming", min: 44 }, { kind: "skill", key: "creativity", min: 42 }],
    scoring: { programming: 0.45, creativity: 0.4, communication: 0.15 },
    bar: 70,
    managerNpcKey: null,
    contactNpcKeys: ["theo"],
    description: "Make games for a living at Kestrel's Old Town studio. Lower pay, higher joy, occasional chaos.",
  },
  {
    key: "harrow_analyst",
    orgKey: "harrow_vale",
    trackKey: "consulting",
    kind: "full_time",
    level: 1,
    title: "Business Analyst",
    payCents: 82_000_00,
    window: "graduate",
    requirements: [{ kind: "degree" }, { kind: "skill", key: "analysis", min: 44 }, { kind: "skill", key: "communication", min: 44 }, { kind: "gpa", min: 3.2 }],
    scoring: { analysis: 0.45, communication: 0.3, business: 0.25 },
    bar: 74,
    managerNpcKey: "vivian",
    contactNpcKeys: ["vivian", "kofi"],
    description: "Two years of client engagements across shipping, health and the public sector. Steep learning curve, steep hours.",
  },
  {
    key: "fernbank_ops_associate",
    orgKey: "fernbank",
    trackKey: "consulting",
    kind: "full_time",
    level: 1,
    title: "Operations Associate",
    payCents: 66_000_00,
    window: "graduate",
    requirements: [{ kind: "degree" }, { kind: "skill", key: "business", min: 36 }, { kind: "skill", key: "communication", min: 40 }],
    scoring: { business: 0.4, communication: 0.35, leadership: 0.25 },
    bar: 62,
    managerNpcKey: "desmond",
    contactNpcKeys: ["desmond"],
    description: "Startup operations: customers, logistics, whatever is on fire this week. Modest salary, early-employee equity.",
  },
];

export const POSITION_BY_KEY = Object.fromEntries(POSITIONS.map((p) => [p.key, p])) as Record<string, PositionDef>;

export interface CareerFamilyDef {
  key: string;
  name: string;
  available: boolean;
  note: string;
}

export const CAREER_FAMILIES: readonly CareerFamilyDef[] = [
  { key: "technology", name: "Technology & engineering", available: true, note: "Software engineering at Lumen Systems or Kestrel Interactive; research in Prof. Brandt's lab." },
  { key: "business", name: "Business & entrepreneurship", available: true, note: "Consulting at Harrow & Vale; operations at Fernbank Labs." },
  { key: "healthcare", name: "Healthcare", available: false, note: "Medical school and clinical careers are in development." },
  { key: "law", name: "Law", available: false, note: "Law school and practice are in development." },
  { key: "education", name: "Education", available: false, note: "Teaching careers are in development." },
  { key: "sports", name: "Sports", available: false, note: "Professional sport is in development." },
  { key: "creative", name: "Entertainment & creative", available: false, note: "Creative careers are in development." },
  { key: "public", name: "Government & public service", available: false, note: "Public service careers are in development." },
];

// Living costs
export const ROOM_AND_PHONE_MONTHLY_CENTS = 45_00;
export const LIVING_MONTHLY_CENTS = 140_00;
export const TAX_RATE = 0.24;
export const CREDIT_LIMIT_CENTS = 1_500_00;
export const CREDIT_MONTHLY_INTEREST = 0.019;
export const SAVINGS_MONTHLY_INTEREST = 0.003;
export const LOAN_MONTHLY_INTEREST = 0.0045;
export const LOAN_GRACE_DAYS = 182;
