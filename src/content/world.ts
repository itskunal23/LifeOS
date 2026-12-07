export const CITY = {
  key: "larkhaven",
  name: "Larkhaven",
  description:
    "A harbour city of brick warehouses, steep streets and ferries that run late. The university sits on the north hill; the money sits by the water.",
};

export type LocationDistrict = "campus" | "city" | "work";

export interface LocationDef {
  key: string;
  name: string;
  kind: string;
  district: LocationDistrict;
  purpose: string;
  description: string;
  /** travel hours from anywhere in the same district / other districts */
  open: [number, number];
  /** only visible once a condition is met (evaluated in engine/world.ts) */
  unlock?: "employed_lumen" | "employed_harrow" | "graduated";
}

export const LOCATIONS: readonly LocationDef[] = [
  {
    key: "fenwick_hall",
    name: "Wexler Hall",
    kind: "Residence",
    district: "campus",
    purpose: "Home for now. Sleep, recover, and live with the people down the corridor.",
    description:
      "A six-storey residence with radiators that clank at 3am. Your room is on the fourth floor, next to the kitchen that is never quite clean.",
    open: [0, 24],
  },
  {
    key: "harbour_flat",
    name: "Your flat",
    kind: "Home",
    district: "city",
    purpose: "Your own place. Rest, recover, and have people over.",
    description: "Second floor above a laundrette on Calloway Street. Thin walls, good light, a view of exactly one crane.",
    open: [0, 24],
    unlock: "graduated",
  },
  {
    key: "quad",
    name: "The Quad",
    kind: "Campus",
    district: "campus",
    purpose: "The middle of everything: lectures, clubs and chance encounters.",
    description:
      "Lawns criss-crossed by shortcuts, the Halverson lecture building on one side and the student union on the other. Someone is always handing out flyers.",
    open: [7, 23],
  },
  {
    key: "penhallow_library",
    name: "Dorsey Library",
    kind: "Library",
    district: "campus",
    purpose: "Quiet hours for coursework, group study and research.",
    description: "Five floors that get quieter as you climb. The top floor has the good desks and the strict librarian.",
    open: [7, 24],
  },
  {
    key: "ridgeline_rec",
    name: "Ridgeline Rec Centre",
    kind: "Gym",
    district: "campus",
    purpose: "Train, clear your head, and meet the early-morning crowd.",
    description: "A gym, a pool and a climbing wall. The rowing team owns the place before 7am.",
    open: [6, 22],
  },
  {
    key: "grindstone",
    name: "The Grindstone",
    kind: "Café",
    district: "campus",
    purpose: "Coffee, cheap lunches and a part-time job if you want one.",
    description: "Mismatched chairs, a chalkboard menu and Luca behind the counter remembering everyone's order.",
    open: [7, 20],
  },
  {
    key: "old_town",
    name: "Old Town",
    kind: "City centre",
    district: "city",
    purpose: "Get off campus. Eat, wander, spend money.",
    description: "Cobbled streets down to the ferry terminal, bookshops, a market on Saturdays and too many places to eat.",
    open: [8, 24],
  },
  {
    key: "the_lantern",
    name: "The Lantern",
    kind: "Music venue",
    district: "city",
    purpose: "Live music, late nights and the people you meet there.",
    description: "A former boathouse with a small stage. Student nights on Thursdays, local bands on weekends.",
    open: [18, 24],
  },
  {
    key: "foundry_nine",
    name: "Foundry Nine",
    kind: "Startup workspace",
    district: "city",
    purpose: "Coworking floor for founders, freelancers and anyone with a pitch.",
    description: "Converted ironworks with long tables, a 3D printer that is always broken and demo nights on the first Friday.",
    open: [8, 23],
  },
  {
    key: "lumen_office",
    name: "Lumen Systems",
    kind: "Tech office",
    district: "work",
    purpose: "Headquarters of the city's biggest software company.",
    description: "Glass, plants and a cafeteria that has opinions about oat milk. Badge access only past the lobby.",
    open: [7, 22],
  },
  {
    key: "harrow_vale_office",
    name: "Harrow & Vale",
    kind: "Consulting firm",
    district: "work",
    purpose: "Strategy consultancy on the waterfront.",
    description: "Quiet carpets, whiteboards full of frameworks and a view of the container cranes.",
    open: [7, 23],
  },
  {
    key: "st_aurelia",
    name: "St. Aurelia Medical Centre",
    kind: "Hospital",
    district: "city",
    purpose: "The city's teaching hospital. Students volunteer here on weekends.",
    description: "A sprawling building with a newer wing glued onto a Victorian one. The volunteer desk is on the ground floor.",
    open: [8, 20],
  },
  {
    key: "brookside_school",
    name: "Brookside Middle School",
    kind: "School",
    district: "city",
    purpose: "University students tutor here through a community programme.",
    description: "Bright corridors, hand-painted murals and a homework club that runs after the last bell.",
    open: [15, 18],
  },
  {
    key: "cormorant_arena",
    name: "Cormorant Arena",
    kind: "Sports arena",
    district: "city",
    purpose: "Home of the Larkhaven Gulls. Game nights fill the harbour with noise.",
    description: "Eight thousand seats, terrible pretzels and the best atmosphere in the city when the Gulls are winning.",
    open: [17, 23],
  },
];

export const LOCATION_BY_KEY = Object.fromEntries(LOCATIONS.map((l) => [l.key, l])) as Record<string, LocationDef>;

export function travelHours(from: string, to: string): number {
  if (from === to) return 0;
  const a = LOCATION_BY_KEY[from];
  const b = LOCATION_BY_KEY[to];
  if (!a || !b) return 1;
  return a.district === b.district ? 0.25 : 0.5;
}

export function travelCostCents(from: string, to: string): number {
  const a = LOCATION_BY_KEY[from];
  const b = LOCATION_BY_KEY[to];
  if (!a || !b || a.district === b.district) return 0;
  return 275; // bus fare
}

export interface OrganizationDef {
  key: string;
  name: string;
  industry: string;
  description: string;
  locationKey: string;
}

export const ORGANIZATIONS: readonly OrganizationDef[] = [
  {
    key: "brookside",
    name: "Brookside School",
    industry: "Education",
    description: "A big, loud secondary school on the east side. Always short of tutors, never short of opinions.",
    locationKey: "brookside_school",
  },
  {
    key: "marlow_finch",
    name: "Marlow & Finch",
    industry: "Law",
    description: "A small, sharp law firm in Old Town that runs a free legal clinic two evenings a week.",
    locationKey: "old_town",
  },
  {
    key: "lumen",
    name: "Lumen Systems",
    industry: "Software",
    description: "Builds the scheduling and logistics software that half the port runs on. 1,400 people, steady growth, slow to change.",
    locationKey: "lumen_office",
  },
  {
    key: "kestrel",
    name: "Kestrel Interactive",
    industry: "Games",
    description: "An independent game studio above a bakery in Old Town. Forty people, one hit, one flop, everyone working on the next one.",
    locationKey: "old_town",
  },
  {
    key: "fernbank",
    name: "Fernbank Labs",
    industry: "Startup",
    description: "A two-year-old startup building tools for small farms. Nine people at Foundry Nine and a lot of optimism.",
    locationKey: "foundry_nine",
  },
  {
    key: "harrow_vale",
    name: "Harrow & Vale",
    industry: "Consulting",
    description: "A strategy consultancy that advises shipping companies, hospitals and the city council. Long hours, sharp people.",
    locationKey: "harrow_vale_office",
  },
  {
    key: "tidewater",
    name: "Tidewater Studio",
    industry: "Design",
    description: "A twelve-person design studio in an old net loft on the harbour. Posters, brands, books, and a dog called Kerning.",
    locationKey: "old_town",
  },
  {
    key: "grindstone",
    name: "The Grindstone",
    industry: "Hospitality",
    description: "The campus café. Pays fairly, schedules around exams.",
    locationKey: "grindstone",
  },
  {
    key: "ashgrove",
    name: "Your university",
    industry: "Education",
    description: "Your university. Employs research assistants from among its students.",
    locationKey: "penhallow_library",
  },
  {
    key: "brookside",
    name: "Brookside School",
    industry: "Education",
    description: "A big, loud secondary school on the east side. Always short of tutors, never short of opinions.",
    locationKey: "brookside_school",
  },
  {
    key: "marlow_finch",
    name: "Marlow & Finch",
    industry: "Law",
    description: "A small, sharp law firm in Old Town that runs a free legal clinic two evenings a week.",
    locationKey: "old_town",
  },
  {
    key: "st_aurelia",
    name: "St. Aurelia Medical Centre",
    industry: "Healthcare",
    description: "Teaching hospital.",
    locationKey: "st_aurelia",
  },
];

export const ORG_BY_KEY = Object.fromEntries(ORGANIZATIONS.map((o) => [o.key, o])) as Record<string, OrganizationDef>;
