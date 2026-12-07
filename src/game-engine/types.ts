// Core domain types for the LifeOS simulation. No React, no IO.

export type SkillKey =
  | "programming"
  | "analysis"
  | "writing"
  | "communication"
  | "leadership"
  | "business"
  | "creativity"
  | "fitness";

export type TraitKey = "openness" | "conscientiousness" | "extraversion" | "agreeableness" | "resilience";
export type Traits = Record<TraitKey, number>; // 0..100

export type StatKey = "energy" | "wellbeing" | "stress";
export type Pronouns = "he" | "she" | "they";
export type Flags = Record<string, number | string | boolean>;

export interface SaveMeta {
  id: string;
  seed: string;
  rngCounter: number;
  version: number;
  day: number; // days since the start of the life (Monday of first term)
  hour: number; // 7..24
  status: "active" | "ended";
}

export interface Character {
  id: string;
  saveId: string;
  firstName: string;
  lastName: string;
  pronouns: Pronouns;
  background: string;
  birthDay: number; // negative: day of birth relative to game day 0
  traits: Traits;
  energy: number;
  wellbeing: number;
  stress: number;
  locationKey: string;
  homeKey: string;
  flags: Flags;
  /** Player-provided identity. Null or absent for saves created before it existed. */
  identity?: CharacterIdentity | null;
}

/**
 * Nationality, cultural background and hometown, exactly as the player chose them. Story
 * text only: no game rule reads these.
 */
export interface CharacterIdentity {
  /** ISO 3166-1 alpha-2 */
  nationality: string | null;
  ethnicities: string[];
  /** Only set when the player chose to self-describe. */
  ethnicitySelfDescribed: string | null;
  hometown: { city: string; countryCode: string; source: "dataset" | "custom" } | null;
}

export interface SkillRow {
  id: string;
  saveId: string;
  skillKey: SkillKey;
  xp: number;
}

export interface InterestRow {
  id: string;
  saveId: string;
  interestKey: string;
}

export interface Npc {
  id: string;
  saveId: string;
  npcKey: string;
  firstName: string;
  lastName: string;
  pronouns: Pronouns;
  birthDay: number;
  traits: Traits;
  occupation: string;
  orgKey: string | null;
  majorKey: string | null;
  status: "active" | "away";
  progress: Record<string, number>; // arc progress, milestones reached (1) etc.
  flags: Flags;
}

export type RelationshipStatus =
  | "acquaintance"
  | "friend"
  | "close_friend"
  | "strained"
  | "dating"
  | "partner";

export interface Relationship {
  id: string;
  saveId: string;
  npcId: string;
  metDay: number | null; // null = not yet met
  closeness: number; // -100..100
  trust: number; // 0..100
  romance: number; // 0..100
  status: RelationshipStatus;
  roles: string[];
  lastInteractionDay: number | null;
  flags: Flags;
}

export interface Memory {
  id: string;
  saveId: string;
  npcId: string;
  day: number;
  kind: string;
  summary: string;
  weight: number; // 1..5
}

export interface RelationshipChange {
  id: string;
  saveId: string;
  npcId: string;
  day: number;
  closenessDelta: number;
  trustDelta: number;
  romanceDelta: number;
  reason: string;
}

export interface EducationRecord {
  id: string;
  saveId: string;
  institutionKey: string;
  majorKey: string | null;
  status: "enrolled" | "graduated" | "withdrawn";
  startDay: number;
  endDay: number | null;
  creditsEarned: number;
  creditsAttempted: number;
  gradePoints: number; // sum(points * credits)
  termsCompleted: number;
  honors: string | null;
}

export interface Enrollment {
  id: string;
  saveId: string;
  educationId: string;
  courseKey: string;
  termIndex: number;
  mastery: number; // 0..100
  sessionsHeld: number;
  sessionsAttended: number;
  lastAttendedDay: number | null;
  assignmentProgress: number; // 0..100 for the current assignment
  assignmentScores: number[];
  examScore: number | null;
  finalScore: number | null;
  letter: string | null;
  status: "active" | "passed" | "failed" | "dropped";
}

export type CareerKind = "part_time" | "internship" | "full_time";

export interface CareerRecord {
  id: string;
  saveId: string;
  positionKey: string;
  orgKey: string;
  trackKey: string; // software | consulting | service | research
  kind: CareerKind;
  level: number;
  title: string;
  status: "pending" | "active" | "completed" | "quit" | "let_go";
  startDay: number;
  endDay: number | null;
  payCents: number; // hourly (part-time), weekly stipend (internship) or annual (full-time)
  performance: number; // 0..100
  metrics: Record<string, number>;
  managerNpcId: string | null;
  lastReviewDay: number | null;
  reviewHistory: { day: number; rating: string; note: string }[];
}

export type ApplicationStatus =
  | "submitted"
  | "interviewing"
  | "offered"
  | "rejected"
  | "accepted"
  | "declined"
  | "expired";

export interface JobApplication {
  id: string;
  saveId: string;
  positionKey: string;
  status: ApplicationStatus;
  appliedDay: number;
  nextStepDay: number;
  score: number | null;
  note: string | null;
}

export type AccountKind = "checking" | "savings" | "credit" | "student_loan";

export interface Account {
  id: string;
  saveId: string;
  kind: AccountKind;
  name: string;
  balanceCents: number; // debt accounts hold negative balances
  limitCents: number | null; // credit limit (positive number)
}

export interface Transaction {
  id: string;
  saveId: string;
  accountId: string;
  day: number;
  amountCents: number;
  category: string;
  description: string;
  balanceAfterCents: number;
}

export interface GameEvent {
  id: string;
  saveId: string;
  eventKey: string;
  day: number;
  status: "pending" | "resolved" | "expired";
  context: Record<string, string | number>;
  choiceKey: string | null;
  resolvedDay: number | null;
  expiresDay: number | null;
  outcome: string | null;
}

export interface Goal {
  id: string;
  saveId: string;
  goalKey: string;
  status: "active" | "completed" | "abandoned";
  createdDay: number;
  completedDay: number | null;
}

export interface Achievement {
  id: string;
  saveId: string;
  achievementKey: string;
  day: number;
}

export type StoryCategory =
  | "education"
  | "career"
  | "relationships"
  | "finance"
  | "life"
  | "achievement"
  | "health";

export interface StoryEntry {
  id: string;
  saveId: string;
  day: number;
  age: number;
  category: StoryCategory;
  title: string;
  body: string;
  significance: 1 | 2 | 3;
  npcId: string | null;
}

export interface Post {
  id: string;
  saveId: string;
  authorNpcId: string | null; // null = the player
  day: number;
  kind: string;
  body: string;
}

export interface Reaction {
  id: string;
  saveId: string;
  postId: string;
  reactorNpcId: string | null; // null = the player
  kind: "applaud" | "support" | "insightful";
  day: number;
}

export interface Message {
  id: string;
  saveId: string;
  npcId: string;
  fromPlayer: boolean;
  day: number;
  hour: number;
  body: string;
  read: boolean;
}

export interface ClubMembership {
  id: string;
  saveId: string;
  clubKey: string;
  status: "active" | "left";
  joinedDay: number;
  leftDay: number | null;
  standing: number; // 0..100
}

export interface Snapshot {
  id: string;
  saveId: string;
  day: number;
  kind: "year_start";
  data: SnapshotData;
}

export interface SnapshotData {
  age: number;
  netWorthCents: number;
  checkingCents: number;
  skills: Record<string, number>;
  friends: number;
  gpa: number | null;
  title: string;
}

export interface ActionLogEntry {
  id: string;
  saveId: string;
  idempotencyKey: string;
  day: number;
  hour: number;
  actionType: string;
  summary: string;
}

export interface GameState {
  save: SaveMeta;
  character: Character;
  skills: SkillRow[];
  interests: InterestRow[];
  npcs: Npc[];
  relationships: Relationship[];
  memories: Memory[];
  relationshipChanges: RelationshipChange[];
  education: EducationRecord[];
  enrollments: Enrollment[];
  careers: CareerRecord[];
  applications: JobApplication[];
  accounts: Account[];
  transactions: Transaction[];
  events: GameEvent[];
  goals: Goal[];
  achievements: Achievement[];
  story: StoryEntry[];
  posts: Post[];
  reactions: Reaction[];
  messages: Message[];
  clubs: ClubMembership[];
  snapshots: Snapshot[];
  log: ActionLogEntry[];
}

/** Names of the persisted collections. Used by the repository to diff and commit. */
export const COLLECTIONS = [
  "skills",
  "interests",
  "npcs",
  "relationships",
  "memories",
  "relationshipChanges",
  "education",
  "enrollments",
  "careers",
  "applications",
  "accounts",
  "transactions",
  "events",
  "goals",
  "achievements",
  "story",
  "posts",
  "reactions",
  "messages",
  "clubs",
  "snapshots",
  "log",
] as const satisfies readonly (keyof GameState)[];

export type CollectionKey = (typeof COLLECTIONS)[number];

/** A single human-readable consequence of an action, shown in feedback. */
export interface Change {
  kind: "skill" | "stat" | "money" | "relationship" | "academic" | "career" | "time" | "item" | "story";
  label: string;
  delta?: number;
  tone: "positive" | "negative" | "neutral";
}

export interface EngineContext {
  newId: () => string;
  /** What the player owns. Omitted means the full game (tests, tools). */
  access?: { fullGame: boolean };
}
