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

export type Mechanic = "sprint" | "engagement" | "shift" | "research" | "portfolio";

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
  /** "portfolio" tracks: what the work builds up to, told as story. Defaults to creative work. */
  milestones?: {
    first: { title: string; body: string };
    credit: { title: string; body: string };
    good: string;
    bad: string;
  };
}

const shiftLevels = (title: string): LevelDef[] => [{ level: 0, title, annualCents: 0, minDays: 0, minPerformance: 0 }];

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
  {
    key: "freelance",
    name: "Freelance creative",
    family: "creative",
    mechanic: "portfolio",
    summary: "Paid commissions you fit around your classes: posters, logos, short films, copy. Every finished piece goes in your portfolio, and a strong portfolio opens studio doors.",
    metrics: [{ key: "portfolio", label: "Portfolio" }],
    focuses: [
      { key: "commission", label: "Work on a commission", description: "Four hours on a paying client's brief.", skill: "creativity", secondary: "communication", metric: "portfolio", hours: 4, energy: 18, stress: 3 },
    ],
    levels: [
      { level: 0, title: "Freelance Illustrator", annualCents: 0, minDays: 0, minPerformance: 0 },
    ],
  },
  {
    key: "creative",
    name: "Design & storytelling",
    family: "creative",
    mechanic: "portfolio",
    summary: "Studio work: concepts, pitches and the slow polish that makes something worth remembering. Your portfolio and how clients react to your pitches decide your reviews.",
    metrics: [
      { key: "portfolio", label: "Portfolio" },
      { key: "pitches", label: "Pitches won" },
      { key: "craft", label: "Craft" },
    ],
    focuses: [
      { key: "make", label: "Make something new", description: "Concepts, sketches and first drafts. Fills the portfolio fastest.", skill: "creativity", secondary: "writing", metric: "portfolio", hours: 8, energy: 26, stress: 4 },
      { key: "pitch", label: "Pitch to a client", description: "Sell the idea in the room. Risky, but wins are noticed.", skill: "communication", secondary: "business", metric: "pitches", hours: 8, energy: 28, stress: 7 },
      { key: "polish", label: "Polish the details", description: "Slow, careful craft. Nobody notices until it's missing.", skill: "creativity", secondary: "analysis", metric: "craft", hours: 8, energy: 22, stress: 3 },
    ],
    levels: [
      { level: 0, title: "Design Intern", annualCents: 0, minDays: 0, minPerformance: 0 },
      { level: 1, title: "Junior Designer", annualCents: 58_000_00, minDays: 0, minPerformance: 0 },
      { level: 2, title: "Designer", annualCents: 72_000_00, minDays: 300, minPerformance: 62, skill: { key: "creativity", min: 60 } },
      { level: 3, title: "Senior Designer", annualCents: 92_000_00, minDays: 540, minPerformance: 70, skill: { key: "creativity", min: 72 } },
      { level: 4, title: "Creative Director", annualCents: 128_000_00, minDays: 720, minPerformance: 78, skill: { key: "leadership", min: 55 } },
    ],
  },
  {
    key: "care_shift",
    name: "Hospital support",
    family: "healthcare",
    mechanic: "portfolio",
    summary: "Paid shifts at St. Aurelia around your classes: wards, wayfinding, patients who need someone to talk to. Every shift counts toward clinical experience.",
    metrics: [{ key: "portfolio", label: "Clinical experience" }],
    focuses: [{ key: "ward", label: "Work a ward shift", description: "Four hours of fetching, listening and noticing.", skill: "communication", secondary: "fitness", metric: "portfolio", hours: 4, energy: 22, stress: 4 }],
    levels: shiftLevels("Healthcare Assistant"),
    milestones: {
      first: { title: "A patient asked for you by name", body: "Mrs. Adeyemi on ward 6 told the charge nurse she wanted \"the student with the good jokes\"." },
      credit: { title: "Logged a hundred hours of clinical experience", body: "The ward sister signed off your hours and wrote you a reference without being asked." },
      good: "A long shift, but you caught something the night team missed. The nurse in charge noticed.",
      bad: "Twelve bed changes and a lot of tea. Hard, unglamorous, necessary.",
    },
  },
  {
    key: "care",
    name: "Clinical research",
    family: "healthcare",
    mechanic: "portfolio",
    summary: "Run studies at St. Aurelia: recruit patients, keep the data honest, and keep the doctors on schedule.",
    metrics: [{ key: "portfolio", label: "Study progress" }, { key: "pitches", label: "Patients recruited" }, { key: "craft", label: "Data quality" }],
    focuses: [
      { key: "make", label: "Run study visits", description: "See participants, take measurements, keep everyone calm.", skill: "communication", secondary: "analysis", metric: "portfolio", hours: 8, energy: 26, stress: 5 },
      { key: "pitch", label: "Recruit participants", description: "Explain the study to patients who have every reason to say no.", skill: "communication", secondary: "writing", metric: "pitches", hours: 8, energy: 28, stress: 6 },
      { key: "polish", label: "Clean the data", description: "Find the errors before the statistician does.", skill: "analysis", secondary: "writing", metric: "craft", hours: 8, energy: 20, stress: 3 },
    ],
    levels: [
      { level: 1, title: "Clinical Research Coordinator", annualCents: 56_000_00, minDays: 0, minPerformance: 0 },
      { level: 2, title: "Senior Research Coordinator", annualCents: 68_000_00, minDays: 300, minPerformance: 62, skill: { key: "analysis", min: 58 } },
      { level: 3, title: "Clinical Trial Manager", annualCents: 88_000_00, minDays: 540, minPerformance: 72, skill: { key: "leadership", min: 50 } },
    ],
    milestones: {
      first: { title: "Your first participant completed a study", body: "Six months of visits, and she brought you biscuits at the last one." },
      credit: { title: "Named on a published trial", body: "Your name is in the acknowledgements of a paper that might change how a disease is treated." },
      good: "Every visit on time, every form complete. The principal investigator actually said thank you.",
      bad: "Two no-shows and a broken centrifuge. Research is mostly waiting.",
    },
  },
  {
    key: "teach_shift",
    name: "Tutoring",
    family: "education",
    mechanic: "portfolio",
    summary: "After-school tutoring at Brookside: fractions, essays and the occasional existential crisis about long division.",
    metrics: [{ key: "portfolio", label: "Students helped" }],
    focuses: [{ key: "tutor", label: "Run a tutoring session", description: "Four hours with Year 8s who'd rather be anywhere else.", skill: "communication", secondary: "leadership", metric: "portfolio", hours: 4, energy: 20, stress: 4 }],
    levels: shiftLevels("Homework Club Tutor"),
    milestones: {
      first: { title: "A student finally got it", body: "Amir solved the equation, looked up, and said \"wait, that's it?\" You'll remember his face." },
      credit: { title: "Brookside asked you to run the club", body: "The head of maths gave you the keys to the homework club and a mug that says WORLD'S OKAYEST TUTOR." },
      good: "The whole table got through the worksheet, and nobody cried, including you.",
      bad: "Forty minutes on why we need algebra. You're still not sure you won.",
    },
  },
  {
    key: "teaching",
    name: "Teaching",
    family: "education",
    mechanic: "portfolio",
    summary: "Your own classroom at Brookside. Lesson plans, marking, and thirty people who will tell you exactly what they think.",
    metrics: [{ key: "portfolio", label: "Lessons taught" }, { key: "pitches", label: "Class engagement" }, { key: "craft", label: "Marking" }],
    focuses: [
      { key: "make", label: "Teach your classes", description: "Six lessons, two break duties, one fire drill.", skill: "communication", secondary: "leadership", metric: "portfolio", hours: 8, energy: 30, stress: 6 },
      { key: "pitch", label: "Try something ambitious", description: "A debate, an experiment, a lesson outside. Risky, memorable.", skill: "creativity", secondary: "communication", metric: "pitches", hours: 8, energy: 30, stress: 7 },
      { key: "polish", label: "Plan and mark", description: "The invisible half of the job.", skill: "writing", secondary: "analysis", metric: "craft", hours: 8, energy: 22, stress: 4 },
    ],
    levels: [
      { level: 1, title: "Teaching Fellow", annualCents: 46_000_00, minDays: 0, minPerformance: 0 },
      { level: 2, title: "Teacher", annualCents: 54_000_00, minDays: 300, minPerformance: 62, skill: { key: "communication", min: 58 } },
      { level: 3, title: "Head of Department", annualCents: 68_000_00, minDays: 540, minPerformance: 72, skill: { key: "leadership", min: 55 } },
    ],
    milestones: {
      first: { title: "Your first class trusted you", body: "Year 9 went quiet when you asked them to. You didn't even have to raise your voice." },
      credit: { title: "A former student came back to say thank you", body: "She's applying to university now. She said it started in your classroom." },
      good: "The lesson landed. Someone asked a question you didn't know the answer to, and that was the best part.",
      bad: "A wasp got in during third period. Nothing was learned. Everyone will remember it forever.",
    },
  },
  {
    key: "law_clinic",
    name: "Legal clinic",
    family: "law",
    mechanic: "portfolio",
    summary: "Paid casework at Marlow & Finch's free legal clinic: tenancy disputes, benefits appeals and letters that make landlords nervous.",
    metrics: [{ key: "portfolio", label: "Cases helped" }],
    focuses: [{ key: "casework", label: "Take clinic cases", description: "Four hours of listening, research and very firm letters.", skill: "writing", secondary: "analysis", metric: "portfolio", hours: 4, energy: 18, stress: 4 }],
    levels: shiftLevels("Legal Clinic Assistant"),
    milestones: {
      first: { title: "Your letter got a family their deposit back", body: "$1,400 back from a landlord who'd been ignoring them for months. One very firm letter." },
      credit: { title: "A barrister asked to see your research", body: "Ms. Finch read your memo, crossed out one word, and used the rest in court." },
      good: "You found the clause that wins it. The supervising solicitor said \"huh\" in a good way.",
      bad: "Three hours of reading regulations that cross-reference each other forever.",
    },
  },
  {
    key: "legal",
    name: "Law",
    family: "law",
    mechanic: "portfolio",
    summary: "Paralegal work at Marlow & Finch: research, drafting and the deadline before the deadline. The road to qualifying starts here.",
    metrics: [{ key: "portfolio", label: "Case research" }, { key: "pitches", label: "Client meetings" }, { key: "craft", label: "Drafting" }],
    focuses: [
      { key: "make", label: "Research a case", description: "Find the precedent nobody else found.", skill: "analysis", secondary: "writing", metric: "portfolio", hours: 8, energy: 26, stress: 5 },
      { key: "pitch", label: "Sit in on client meetings", description: "Take notes, read the room, say nothing unless asked.", skill: "communication", secondary: "business", metric: "pitches", hours: 8, energy: 24, stress: 5 },
      { key: "polish", label: "Draft documents", description: "Every comma matters. Literally, in court.", skill: "writing", secondary: "analysis", metric: "craft", hours: 8, energy: 22, stress: 4 },
    ],
    levels: [
      { level: 1, title: "Paralegal", annualCents: 52_000_00, minDays: 0, minPerformance: 0 },
      { level: 2, title: "Senior Paralegal", annualCents: 64_000_00, minDays: 300, minPerformance: 62, skill: { key: "writing", min: 60 } },
      { level: 3, title: "Trainee Solicitor", annualCents: 78_000_00, minDays: 540, minPerformance: 72, skill: { key: "analysis", min: 62 } },
    ],
    milestones: {
      first: { title: "Your research won a hearing", body: "The judge quoted a case you'd dug up at 11pm. Nobody knows that but you, and that's fine." },
      credit: { title: "The partners noticed you", body: "Marlow put you on the firm's biggest case and said \"don't make me regret it\"." },
      good: "A clean, tight day. The partner read your draft and changed nothing.",
      bad: "Bundles, binders and a photocopier with a personal grudge.",
    },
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
  {
    key: "tidewater_freelance",
    orgKey: "tidewater",
    trackKey: "freelance",
    kind: "part_time",
    level: 0,
    title: "Freelance Illustrator",
    payCents: 21_00,
    window: "student_anytime",
    requirements: [{ kind: "student" }, { kind: "skill", key: "creativity", min: 18 }],
    scoring: { creativity: 0.7, communication: 0.3 },
    bar: 25,
    managerNpcKey: null,
    contactNpcKeys: ["sol"],
    description: "Tidewater Studio farms out small commissions to students: gig posters, menus, the odd logo. $21 an hour, and every piece is yours to show.",
  },
  {
    key: "tidewater_design_intern",
    orgKey: "tidewater",
    trackKey: "creative",
    kind: "internship",
    level: 0,
    title: "Design Intern",
    payCents: 680_00,
    window: "internship_season",
    requirements: [{ kind: "student" }, { kind: "terms", min: 1 }, { kind: "skill", key: "creativity", min: 30 }, { kind: "skill", key: "communication", min: 22 }],
    scoring: { creativity: 0.55, communication: 0.25, writing: 0.2 },
    bar: 52,
    managerNpcKey: null,
    contactNpcKeys: ["sol"],
    description: "A summer in Tidewater's harbour-front studio on real client work: a festival identity, a ferry company rebrand, a cookbook.",
  },
  {
    key: "kestrel_narrative_intern",
    orgKey: "kestrel",
    trackKey: "creative",
    kind: "internship",
    level: 0,
    title: "Art & Narrative Intern",
    payCents: 760_00,
    window: "internship_season",
    requirements: [{ kind: "student" }, { kind: "terms", min: 1 }, { kind: "skill", key: "creativity", min: 34 }, { kind: "skill", key: "writing", min: 26 }],
    scoring: { creativity: 0.5, writing: 0.35, communication: 0.15 },
    bar: 56,
    managerNpcKey: null,
    contactNpcKeys: ["theo"],
    description: "Write dialogue, sketch characters and argue about lore with Kestrel's tiny story team. They ship what interns make.",
  },
  {
    key: "tidewater_junior_designer",
    orgKey: "tidewater",
    trackKey: "creative",
    kind: "full_time",
    level: 1,
    title: "Junior Designer",
    payCents: 58_000_00,
    window: "graduate",
    requirements: [{ kind: "degree" }, { kind: "skill", key: "creativity", min: 46 }, { kind: "skill", key: "communication", min: 34 }],
    scoring: { creativity: 0.55, communication: 0.25, business: 0.2 },
    bar: 66,
    managerNpcKey: null,
    contactNpcKeys: ["sol"],
    description: "Join Tidewater full time. Clients across the harbour, a studio dog, and work you'll see on the side of buses.",
  },
  {
    key: "kestrel_narrative_designer",
    orgKey: "kestrel",
    trackKey: "creative",
    kind: "full_time",
    level: 1,
    title: "Junior Narrative Designer",
    payCents: 64_000_00,
    window: "graduate",
    requirements: [{ kind: "degree" }, { kind: "skill", key: "creativity", min: 44 }, { kind: "skill", key: "writing", min: 44 }],
    scoring: { creativity: 0.45, writing: 0.4, communication: 0.15 },
    bar: 70,
    managerNpcKey: null,
    contactNpcKeys: ["theo"],
    description: "Write the stories players remember at Kestrel. Lower pay than tech, more fan mail.",
  },
  {
    key: "aurelia_healthcare_assistant",
    orgKey: "st_aurelia",
    trackKey: "care_shift",
    kind: "part_time",
    level: 0,
    title: "Healthcare Assistant",
    payCents: 18_50,
    window: "student_anytime",
    requirements: [{ kind: "student" }, { kind: "skill", key: "communication", min: 16 }],
    scoring: { communication: 0.6, fitness: 0.4 },
    bar: 20,
    managerNpcKey: null,
    contactNpcKeys: [],
    description: "Paid ward shifts at St. Aurelia, scheduled around lectures. $18.50 an hour and the best clinical experience a student can get.",
  },
  {
    key: "aurelia_research_coordinator",
    orgKey: "st_aurelia",
    trackKey: "care",
    kind: "full_time",
    level: 1,
    title: "Clinical Research Coordinator",
    payCents: 56_000_00,
    window: "graduate",
    requirements: [{ kind: "degree" }, { kind: "skill", key: "analysis", min: 40 }, { kind: "skill", key: "communication", min: 40 }],
    scoring: { analysis: 0.4, communication: 0.4, writing: 0.2 },
    bar: 62,
    managerNpcKey: null,
    contactNpcKeys: [],
    description: "Run clinical studies at St. Aurelia. The first step toward medicine, research or both.",
  },
  {
    key: "brookside_tutor",
    orgKey: "brookside",
    trackKey: "teach_shift",
    kind: "part_time",
    level: 0,
    title: "Homework Club Tutor",
    payCents: 17_00,
    window: "student_anytime",
    requirements: [{ kind: "student" }, { kind: "skill", key: "communication", min: 14 }],
    scoring: { communication: 0.6, leadership: 0.4 },
    bar: 18,
    managerNpcKey: null,
    contactNpcKeys: ["nadia"],
    description: "After-school tutoring at Brookside School. $17 an hour and Year 8s who will keep you humble.",
  },
  {
    key: "brookside_teaching_fellow",
    orgKey: "brookside",
    trackKey: "teaching",
    kind: "full_time",
    level: 1,
    title: "Teaching Fellow",
    payCents: 46_000_00,
    window: "graduate",
    requirements: [{ kind: "degree" }, { kind: "skill", key: "communication", min: 42 }, { kind: "skill", key: "leadership", min: 30 }],
    scoring: { communication: 0.5, leadership: 0.3, writing: 0.2 },
    bar: 58,
    managerNpcKey: null,
    contactNpcKeys: ["nadia"],
    description: "Two years teaching at Brookside on the fellowship programme, with a mentor and your own classes from week one.",
  },
  {
    key: "marlow_clinic_assistant",
    orgKey: "marlow_finch",
    trackKey: "law_clinic",
    kind: "part_time",
    level: 0,
    title: "Legal Clinic Assistant",
    payCents: 19_00,
    window: "student_anytime",
    requirements: [{ kind: "student" }, { kind: "skill", key: "writing", min: 18 }],
    scoring: { writing: 0.6, analysis: 0.4 },
    bar: 25,
    managerNpcKey: null,
    contactNpcKeys: [],
    description: "Paid casework at Marlow & Finch's free legal clinic. $19 an hour helping people who can't afford a lawyer.",
  },
  {
    key: "marlow_paralegal",
    orgKey: "marlow_finch",
    trackKey: "legal",
    kind: "full_time",
    level: 1,
    title: "Paralegal",
    payCents: 52_000_00,
    window: "graduate",
    requirements: [{ kind: "degree" }, { kind: "skill", key: "writing", min: 44 }, { kind: "skill", key: "analysis", min: 40 }],
    scoring: { writing: 0.45, analysis: 0.4, communication: 0.15 },
    bar: 66,
    managerNpcKey: null,
    contactNpcKeys: [],
    description: "Join Marlow & Finch as a paralegal. Long hours, sharp minds, and a path to qualifying as a solicitor.",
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
  { key: "healthcare", name: "Healthcare", available: true, note: "Ward shifts at St. Aurelia from your first term; clinical research after graduation. Medical school is coming later." },
  { key: "law", name: "Law", available: true, note: "Casework at Marlow & Finch's legal clinic as a student; paralegal work after graduation." },
  { key: "education", name: "Education", available: true, note: "Tutoring at Brookside School as a student; a teaching fellowship after graduation." },
  { key: "sports", name: "Sports", available: false, note: "Professional sport is in development." },
  { key: "creative", name: "Design & storytelling", available: true, note: "Freelance commissions from your first term; design at Tidewater Studio and narrative work at Kestrel Interactive." },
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
