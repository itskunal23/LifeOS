// What can be owned. One-time purchases only: no subscriptions, timers, pay-to-skip or loot
// boxes. Prices are deliberately not hard-coded here; see FULL_GAME_PRICE_LABEL in .env.example.

export type ProductKey = "full_game";

export interface ProductDef {
  key: ProductKey;
  kind: "unlock" | "expansion";
  name: string;
  tagline: string;
  includes: string[];
}

export const FULL_GAME: ProductDef = {
  key: "full_game",
  kind: "unlock",
  name: "LifeOS: the full life",
  tagline: "Keep living this life past the first year, for as long as you like.",
  includes: [
    "Every year after the first: internships, graduation, your first job and life after graduation",
    "Careers in engineering, game development, consulting, operations and research, with promotions and reviews",
    "Up to 6 lives at once instead of 2",
    "Three more backgrounds to start from",
  ],
};

export const PRODUCTS: Record<ProductKey, ProductDef> = { full_game: FULL_GAME };

/** One-time expansions (a new city, new careers, new people) get their own keys later. */
export const EXPANSIONS: ProductDef[] = [];

export const SAVE_SLOTS = { free: 2, full: 6 } as const;

export const FREE_TIER_SUMMARY = "The whole first year is free: two terms, your first exams, and everyone you meet.";
