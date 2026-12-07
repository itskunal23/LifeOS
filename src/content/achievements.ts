import { account, cash, currentEducation, gpa, hasDegree, skillLevel } from "@/game-engine/state";
import type { GameState } from "@/game-engine/types";

export interface AchievementDef {
  key: string;
  name: string;
  description: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { key: "first_friend", name: "Someone in your corner", description: "Became friends with someone at university." },
  { key: "close_friend", name: "Two a.m. friend", description: "Built a close friendship." },
  { key: "deans_list", name: "Dean's list", description: "Finished a term with a GPA of 3.7 or higher." },
  { key: "first_paycheck", name: "First paycheck", description: "Earned money from a job." },
  { key: "club_officer", name: "Elected", description: "Became an officer of a club." },
  { key: "first_internship", name: "Foot in the door", description: "Started an internship." },
  { key: "return_offer", name: "Asked back", description: "Received a full-time offer from an internship." },
  { key: "graduated", name: "Cap and gown", description: "Graduated from university." },
  { key: "first_job", name: "Day one", description: "Started a full-time job." },
  { key: "promoted", name: "Moving up", description: "Earned a promotion." },
  { key: "in_love", name: "Something real", description: "Started dating someone." },
  { key: "savings_5k", name: "Cushion", description: "Built up $5,000 in savings." },
  { key: "fit", name: "Engine room", description: "Reached a fitness level of 60." },
];

export const ACHIEVEMENT_BY_KEY = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.key, a])) as Record<string, AchievementDef>;

export interface GoalDef {
  key: string;
  name: string;
  description: string;
  check: (s: GameState) => boolean;
  progress: (s: GameState) => { value: number; label: string };
}

const friendsCount = (s: GameState, statuses: string[]) => s.relationships.filter((r) => statuses.includes(r.status)).length;

export const GOALS: readonly GoalDef[] = [
  {
    key: "close_friend",
    name: "Find your people",
    description: "Build at least one close friendship.",
    check: (s) => friendsCount(s, ["close_friend", "dating", "partner"]) >= 1,
    progress: (s) => {
      const best = Math.max(0, ...s.relationships.map((r) => r.closeness));
      return { value: Math.min(1, best / 70), label: `Closest bond ${Math.round(best)}/70` };
    },
  },
  {
    key: "honours_gpa",
    name: "Academic standout",
    description: "Hold a cumulative GPA of 3.7 or higher after at least two terms.",
    check: (s) => {
      const e = currentEducation(s) ?? s.education[0];
      return !!e && e.termsCompleted >= 2 && (gpa(e) ?? 0) >= 3.7;
    },
    progress: (s) => {
      const g = gpa(currentEducation(s) ?? s.education[0]);
      return { value: g === null ? 0 : Math.min(1, g / 3.7), label: g === null ? "No grades yet" : `GPA ${g.toFixed(2)} / 3.70` };
    },
  },
  {
    key: "savings",
    name: "Rainy-day fund",
    description: "Have $3,000 across checking and savings.",
    check: (s) => cash(s) + (account(s, "savings")?.balanceCents ?? 0) >= 3_000_00,
    progress: (s) => {
      const total = cash(s) + (account(s, "savings")?.balanceCents ?? 0);
      return { value: Math.max(0, Math.min(1, total / 3_000_00)), label: `$${Math.round(total / 100).toLocaleString("en-US")} / $3,000` };
    },
  },
  {
    key: "get_fit",
    name: "Get strong",
    description: "Reach a fitness level of 50.",
    check: (s) => skillLevel(s, "fitness") >= 50,
    progress: (s) => ({ value: Math.min(1, skillLevel(s, "fitness") / 50), label: `Fitness ${skillLevel(s, "fitness")}/50` }),
  },
  {
    key: "internship",
    name: "Land an internship",
    description: "Accept an internship offer before you graduate.",
    check: (s) => s.careers.some((c) => c.kind === "internship"),
    progress: (s) => {
      const apps = s.applications.filter((a) => a.status !== "expired").length;
      return { value: s.careers.some((c) => c.kind === "internship") ? 1 : Math.min(0.6, apps * 0.2), label: `${apps} application${apps === 1 ? "" : "s"} sent` };
    },
  },
  {
    key: "graduate",
    name: "Walk at graduation",
    description: "Complete your degree.",
    check: (s) => hasDegree(s),
    progress: (s) => {
      const e = currentEducation(s);
      const credits = e?.creditsEarned ?? (hasDegree(s) ? 112 : 0);
      return { value: Math.min(1, credits / 112), label: `${credits} / 112 credits` };
    },
  },
  {
    key: "promotion",
    name: "First promotion",
    description: "Get promoted in a full-time role.",
    check: (s) => s.achievements.some((a) => a.achievementKey === "promoted"),
    progress: (s) => {
      const job = s.careers.find((c) => c.status === "active" && c.kind === "full_time");
      return { value: job ? Math.min(0.9, job.performance / 100) : 0, label: job ? `Performance ${Math.round(job.performance)}` : "No full-time role yet" };
    },
  },
];

export const GOAL_BY_KEY = Object.fromEntries(GOALS.map((g) => [g.key, g])) as Record<string, GoalDef>;
export const MAX_ACTIVE_GOALS = 3;
