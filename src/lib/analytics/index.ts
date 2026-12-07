import "server-only";
import { log } from "@/lib/logging/logger";

// Product analytics behind a tiny interface so a provider (PostHog, Amplitude, …) can be
// swapped in. Events carry ids and game facts only — no names, emails or free text.
export type AnalyticsEvent =
  | "onboarding_completed"
  | "first_meaningful_decision"
  | "first_activity_completed"
  | "first_relationship"
  | "first_week_completed"
  | "first_term_completed"
  | "first_internship_application"
  | "first_career_transition"
  | "annual_recap_viewed"
  | "returned_to_save"
  | "free_tier_completed"
  | "unlock_viewed"
  | "unlock_requested"
  | "full_game_unlocked";

export interface AnalyticsProvider {
  track(userId: string, event: AnalyticsEvent, props?: Record<string, string | number | boolean>): void;
}

const logProvider: AnalyticsProvider = {
  track(userId, event, props) {
    if (process.env.ANALYTICS_LOG === "1") log.info("analytics", { userId, event, ...props });
  },
};

let provider: AnalyticsProvider = logProvider;
export function setAnalyticsProvider(p: AnalyticsProvider) {
  provider = p;
}
export function track(userId: string, event: AnalyticsEvent, props?: Record<string, string | number | boolean>) {
  try {
    provider.track(userId, event, props);
  } catch {
    // Analytics must never break gameplay.
  }
}
