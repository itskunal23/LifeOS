import type { SkillKey } from "@/game-engine/types";

export interface CourseDef {
  key: string;
  code: string;
  title: string;
  level: 1 | 2 | 3 | 4;
  credits: number;
  difficulty: number; // 0.8 easy … 1.3 hard
  skills: SkillKey[];
  days: number[]; // weekdays the lecture meets (0 = Monday)
  hour: number; // lecture start
  prereqs: string[];
  blurb: string;
}

export const LECTURE_HOURS = 1.5;

export const COURSES: readonly CourseDef[] = [
  // Level 1
  { key: "cs101", code: "CS 101", title: "Introduction to Programming", level: 1, credits: 4, difficulty: 1.1, skills: ["programming", "analysis"], days: [0, 2], hour: 9, prereqs: [], blurb: "Variables to recursion in fourteen weeks. Weekly problem sets." },
  { key: "math110", code: "MATH 110", title: "Calculus & Modelling", level: 1, credits: 4, difficulty: 1.2, skills: ["analysis"], days: [1, 3], hour: 9, prereqs: [], blurb: "Rates of change, applied to things that actually change." },
  { key: "writ100", code: "WRIT 100", title: "Academic Writing", level: 1, credits: 4, difficulty: 0.85, skills: ["writing", "communication"], days: [1, 3], hour: 11, prereqs: [], blurb: "How to make an argument someone else can follow." },
  { key: "econ101", code: "ECON 101", title: "Principles of Economics", level: 1, credits: 4, difficulty: 1.0, skills: ["business", "analysis"], days: [0, 2], hour: 11, prereqs: [], blurb: "Supply, demand and why your rent is what it is." },
  { key: "psy101", code: "PSY 101", title: "Introduction to Psychology", level: 1, credits: 4, difficulty: 0.9, skills: ["communication", "analysis"], days: [0, 2], hour: 14, prereqs: [], blurb: "Memory, motivation, and the experiments that changed the field." },
  { key: "bio110", code: "BIO 110", title: "Cells & Systems", level: 1, credits: 4, difficulty: 1.15, skills: ["analysis"], days: [1, 3], hour: 14, prereqs: [], blurb: "From organelles to organisms. Lab reports every other week." },
  { key: "art120", code: "ART 120", title: "Visual Storytelling", level: 1, credits: 4, difficulty: 0.85, skills: ["creativity", "writing"], days: [4], hour: 10, prereqs: [], blurb: "Frames, sequences and the stories images tell on their own." },
  { key: "bus110", code: "BUS 110", title: "Foundations of Business", level: 1, credits: 4, difficulty: 0.9, skills: ["business", "communication"], days: [4], hour: 13, prereqs: [], blurb: "How organisations make, sell and survive." },
  { key: "phil101", code: "PHIL 101", title: "Ethics & Society", level: 1, credits: 4, difficulty: 0.9, skills: ["writing", "communication"], days: [0, 2], hour: 16, prereqs: [], blurb: "What we owe each other, argued properly." },
  { key: "hist120", code: "HIST 120", title: "The Port City", level: 1, credits: 4, difficulty: 0.9, skills: ["writing", "analysis"], days: [1, 3], hour: 16, prereqs: [], blurb: "Larkhaven from fishing village to container port." },
  { key: "comm140", code: "COMM 140", title: "Public Speaking", level: 1, credits: 4, difficulty: 0.85, skills: ["communication", "leadership"], days: [4], hour: 15, prereqs: [], blurb: "Five speeches, each scarier than the last." },
  { key: "env140", code: "ENV 140", title: "Climate & Coasts", level: 1, credits: 4, difficulty: 0.95, skills: ["analysis", "writing"], days: [0, 2], hour: 16, prereqs: [], blurb: "Tides, storms and what a rising sea means for a harbour city." },
  // Level 2
  { key: "cs201", code: "CS 201", title: "Data Structures & Algorithms", level: 2, credits: 4, difficulty: 1.3, skills: ["programming", "analysis"], days: [0, 2], hour: 9, prereqs: ["cs101"], blurb: "Trees, graphs and the interview questions everyone fears." },
  { key: "cs220", code: "CS 220", title: "Software Design", level: 2, credits: 4, difficulty: 1.1, skills: ["programming", "communication"], days: [1, 3], hour: 11, prereqs: ["cs101"], blurb: "Building software with other people. Team project all term." },
  { key: "stat200", code: "STAT 200", title: "Statistics for Decisions", level: 2, credits: 4, difficulty: 1.1, skills: ["analysis"], days: [1, 3], hour: 9, prereqs: [], blurb: "Uncertainty, evidence and how not to lie with charts." },
  { key: "bus210", code: "BUS 210", title: "Marketing", level: 2, credits: 4, difficulty: 0.95, skills: ["business", "creativity"], days: [0, 2], hour: 14, prereqs: ["bus110"], blurb: "Who buys things, and why they think they do." },
  { key: "bus220", code: "BUS 220", title: "Financial Accounting", level: 2, credits: 4, difficulty: 1.15, skills: ["business", "analysis"], days: [1, 3], hour: 14, prereqs: ["econ101"], blurb: "Balance sheets, cash flow, and spotting trouble early." },
  { key: "psy210", code: "PSY 210", title: "Social Psychology", level: 2, credits: 4, difficulty: 1.0, skills: ["communication", "writing"], days: [0, 2], hour: 11, prereqs: ["psy101"], blurb: "Groups, persuasion and conformity." },
  { key: "bio220", code: "BIO 220", title: "Genetics", level: 2, credits: 4, difficulty: 1.25, skills: ["analysis"], days: [1, 3], hour: 11, prereqs: ["bio110"], blurb: "Inheritance, variation and CRISPR ethics." },
  { key: "med210", code: "MED 210", title: "Interactive Media", level: 2, credits: 4, difficulty: 1.0, skills: ["creativity", "programming"], days: [4], hour: 10, prereqs: ["art120"], blurb: "Prototypes, playtests and making things people can touch." },
  { key: "cs250", code: "CS 250", title: "Web Development", level: 2, credits: 4, difficulty: 1.0, skills: ["programming", "creativity"], days: [1, 3], hour: 16, prereqs: ["cs101"], blurb: "Ship a real website every three weeks." },
  { key: "econ250", code: "ECON 250", title: "Behavioural Economics", level: 2, credits: 4, difficulty: 1.05, skills: ["business", "analysis"], days: [0, 2], hour: 16, prereqs: ["econ101"], blurb: "Why people don't behave like the models say." },
  { key: "art230", code: "ART 230", title: "Photography", level: 2, credits: 4, difficulty: 0.9, skills: ["creativity"], days: [4], hour: 13, prereqs: [], blurb: "Film and digital, darkroom included." },
  { key: "edu210", code: "EDU 210", title: "How People Learn", level: 2, credits: 4, difficulty: 0.95, skills: ["communication", "writing"], days: [1, 3], hour: 14, prereqs: [], blurb: "Memory, motivation and the science of teaching." },
  { key: "hlth220", code: "HLTH 220", title: "Public Health", level: 2, credits: 4, difficulty: 1.05, skills: ["analysis", "communication"], days: [0, 2], hour: 11, prereqs: [], blurb: "Populations, prevention and the politics of both." },
  // Level 3
  { key: "cs310", code: "CS 310", title: "Systems & Networks", level: 3, credits: 4, difficulty: 1.3, skills: ["programming", "analysis"], days: [0, 2], hour: 11, prereqs: ["cs201"], blurb: "What actually happens between keypress and screen." },
  { key: "cs330", code: "CS 330", title: "Human-Centred Design", level: 3, credits: 4, difficulty: 1.0, skills: ["creativity", "communication"], days: [1, 3], hour: 14, prereqs: [], blurb: "Interview users, sketch, test, repeat." },
  { key: "bus310", code: "BUS 310", title: "Corporate Strategy", level: 3, credits: 4, difficulty: 1.15, skills: ["business", "leadership"], days: [0, 2], hour: 9, prereqs: ["bus110"], blurb: "Case method. Cold calls. Come prepared." },
  { key: "bus330", code: "BUS 330", title: "Entrepreneurship Studio", level: 3, credits: 4, difficulty: 1.05, skills: ["business", "leadership", "creativity"], days: [3], hour: 16, prereqs: [], blurb: "Teams pitch real ventures to local investors at term's end." },
  { key: "psy320", code: "PSY 320", title: "Research Methods", level: 3, credits: 4, difficulty: 1.15, skills: ["analysis", "writing"], days: [1, 3], hour: 9, prereqs: ["psy101"], blurb: "Design a study, run it, defend it." },
  { key: "bio330", code: "BIO 330", title: "Human Physiology", level: 3, credits: 4, difficulty: 1.25, skills: ["analysis"], days: [0, 2], hour: 14, prereqs: ["bio220"], blurb: "The body as a set of systems that keep each other honest." },
  { key: "data300", code: "DATA 300", title: "Data Science Practice", level: 3, credits: 4, difficulty: 1.2, skills: ["programming", "analysis"], days: [1, 3], hour: 16, prereqs: ["stat200"], blurb: "Messy real datasets from the city council." },
  { key: "mgt320", code: "MGT 320", title: "Leading Teams", level: 3, credits: 4, difficulty: 1.0, skills: ["leadership", "communication"], days: [4], hour: 10, prereqs: [], blurb: "Feedback, conflict and running a meeting people don't dread." },
  { key: "writ300", code: "WRIT 300", title: "Professional Writing", level: 3, credits: 4, difficulty: 0.95, skills: ["writing"], days: [0, 2], hour: 16, prereqs: ["writ100"], blurb: "Proposals, memos and the one-page summary." },
  { key: "law300", code: "LAW 300", title: "Law & Everyday Life", level: 3, credits: 4, difficulty: 1.1, skills: ["analysis", "writing"], days: [1, 3], hour: 11, prereqs: [], blurb: "Contracts, tenancy and the fine print you'll sign." },
  // Level 4
  { key: "cs410", code: "CS 410", title: "Capstone Project", level: 4, credits: 4, difficulty: 1.2, skills: ["programming", "leadership"], days: [1, 3], hour: 16, prereqs: ["cs201"], blurb: "A year of building for a real client. Your portfolio piece." },
  { key: "bus410", code: "BUS 410", title: "Consulting Practicum", level: 4, credits: 4, difficulty: 1.1, skills: ["business", "communication"], days: [1, 3], hour: 16, prereqs: ["bus310"], blurb: "Student teams advise a Larkhaven business. Final presentation to the owner." },
  { key: "psy410", code: "PSY 410", title: "Thesis Seminar", level: 4, credits: 4, difficulty: 1.2, skills: ["writing", "analysis"], days: [4], hour: 10, prereqs: ["psy320"], blurb: "Your own research question, start to finish." },
  { key: "bio410", code: "BIO 410", title: "Clinical Science Seminar", level: 4, credits: 4, difficulty: 1.2, skills: ["analysis", "communication"], days: [4], hour: 13, prereqs: ["bio330"], blurb: "Case studies with residents from St. Aurelia." },
  { key: "med410", code: "MED 410", title: "Portfolio Studio", level: 4, credits: 4, difficulty: 1.0, skills: ["creativity", "writing"], days: [1, 3], hour: 14, prereqs: ["med210"], blurb: "One body of work, critiqued every week." },
  { key: "cs420", code: "CS 420", title: "Machine Learning", level: 4, credits: 4, difficulty: 1.3, skills: ["programming", "analysis"], days: [0, 2], hour: 14, prereqs: ["cs201"], blurb: "Models that learn, and how they fail." },
  { key: "soc410", code: "SOC 410", title: "Cities & Society", level: 4, credits: 4, difficulty: 1.0, skills: ["analysis", "writing"], days: [1, 3], hour: 9, prereqs: [], blurb: "Who a city is built for, and who it leaves out." },
  { key: "bus420", code: "BUS 420", title: "Venture Lab", level: 4, credits: 4, difficulty: 1.1, skills: ["business", "leadership"], days: [0, 2], hour: 16, prereqs: ["bus110"], blurb: "Run a small venture for a term. Real customers, real money (a little)." },
];

export const COURSE_BY_KEY = Object.fromEntries(COURSES.map((c) => [c.key, c])) as Record<string, CourseDef>;

export interface MajorDef {
  key: string;
  name: string;
  description: string;
  required: string[];
  careerHint: string;
}

export const MAJORS: readonly MajorDef[] = [
  {
    key: "cs",
    name: "Computer Science",
    description: "Programming, systems and design. Heavy problem sets; strong job market.",
    required: ["cs101", "math110", "cs201", "cs220", "stat200", "cs310", "cs410"],
    careerHint: "Opens software engineering internships and roles.",
  },
  {
    key: "business",
    name: "Business",
    description: "Strategy, finance and marketing, taught through cases and team projects.",
    required: ["econ101", "bus110", "bus210", "bus220", "stat200", "bus310", "bus410"],
    careerHint: "Opens consulting, startup and analyst roles.",
  },
  {
    key: "psychology",
    name: "Psychology",
    description: "How people think and behave, and how to study it properly.",
    required: ["psy101", "writ100", "psy210", "stat200", "psy320", "psy410"],
    careerHint: "Pairs well with research, product and people-facing roles.",
  },
  {
    key: "biology",
    name: "Biology",
    description: "The life sciences, with labs. The usual route toward medicine.",
    required: ["bio110", "math110", "bio220", "stat200", "bio330", "bio410"],
    careerHint: "Foundation for healthcare paths (coming in a future update).",
  },
  {
    key: "media",
    name: "Media & Design",
    description: "Visual storytelling, interactive work and a portfolio by graduation.",
    required: ["art120", "writ100", "med210", "cs330", "med410"],
    careerHint: "Opens creative and game-studio roles.",
  },
];

export const MAJOR_BY_KEY = Object.fromEntries(MAJORS.map((m) => [m.key, m])) as Record<string, MajorDef>;

export const GRADUATION_CREDITS = 112;
export const GRADUATION_MIN_GPA = 2.0;
export const MIN_COURSES = 3;
export const MAX_COURSES = 5;
export const STANDARD_COURSES = 4;
export const DECLARE_MAJOR_BY_TERM = 3; // must declare before the start of term index 3 (spring, year 2)

export const LETTERS: { min: number; letter: string; points: number }[] = [
  { min: 93, letter: "A", points: 4.0 },
  { min: 90, letter: "A-", points: 3.7 },
  { min: 87, letter: "B+", points: 3.3 },
  { min: 83, letter: "B", points: 3.0 },
  { min: 80, letter: "B-", points: 2.7 },
  { min: 77, letter: "C+", points: 2.3 },
  { min: 73, letter: "C", points: 2.0 },
  { min: 70, letter: "C-", points: 1.7 },
  { min: 60, letter: "D", points: 1.0 },
  { min: 0, letter: "F", points: 0 },
];
