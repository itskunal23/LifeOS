import { seededFloat } from "@/game-engine/rng";
import type { Flags, GameState } from "@/game-engine/types";

/**
 * Each new life gets three university offers, generated from a seed. Names follow the
 * patterns real institutions use (state, founder, institute of technology) and are built
 * from plain geography and surnames, so they read as real places without being one.
 */

export type UniversityType = "public" | "private" | "tech";

export interface University {
  type: UniversityType;
  name: string;
  shortName: string;
  mascot: string;
  colors: string;
  /** multiplies base tuition */
  tuitionFactor: number;
  pitch: string;
}

export const UNIVERSITY_TYPES: Record<UniversityType, { label: string; tuitionFactor: number; summary: string }> = {
  public: { label: "Public university", tuitionFactor: 0.75, summary: "Cheapest option. Big lectures, a huge alumni network and a career fair every employer in the city shows up to." },
  private: { label: "Private college", tuitionFactor: 1.6, summary: "Most expensive. Small seminars, professors who learn your name, and more debt when you leave." },
  tech: { label: "Institute of technology", tuitionFactor: 1.15, summary: "Mid-priced and demanding. Known for engineering and computing, and for students who don't sleep in exam season." },
};

// Plain place names around Larkhaven, the city every campus sits in.
const REGIONS = ["Calder", "Ardley", "Tennant Valley", "East Harbour", "Northmoor", "Wrexford County", "Saltmarsh", "Upper Calder"];
const PLACES = ["Larkhaven", "Eastport", "Corran", "Ferris Point", "Holloway Bay", "Marston", "Kettering Hill", "Granton"];
const FOUNDERS = ["Hadley", "Whitcombe", "Ostrander", "Kellerman", "Abernethy", "Sorensen", "Mabry", "Ferrante", "Pruett", "Lindqvist"];
const MASCOTS = ["Ospreys", "Herons", "Mariners", "Pilots", "Foxes", "Gulls", "Otters", "Lighthouse Keepers", "Tugboats", "Badgers"];
const COLORS = ["navy and gold", "forest green and white", "maroon and grey", "teal and black", "red and silver", "royal blue and orange", "purple and white"];

/** "Wrexford County" reads as "Wrexford"; multi-word places keep every word. */
const short = (region: string) => region.replace(/ County$/, "");

type Pattern = (r: () => number) => { name: string; shortName: string };
const at = <T,>(list: readonly T[], r: () => number) => list[Math.floor(r() * list.length)]!;

const PATTERNS: Record<UniversityType, Pattern[]> = {
  public: [
    (r) => {
      const p = at(PLACES, r);
      return { name: `${p} State University`, shortName: `${p} State` };
    },
    (r) => {
      const g = at(REGIONS, r);
      return { name: `University of ${g}`, shortName: short(g) };
    },
    (r) => {
      const g = at(REGIONS, r);
      return { name: `${g} State University`, shortName: `${short(g)} State` };
    },
  ],
  private: [
    (r) => {
      const f = at(FOUNDERS, r);
      return { name: `${f} College`, shortName: f };
    },
    (r) => {
      const f = at(FOUNDERS, r);
      return { name: `${f} University`, shortName: f };
    },
    (r) => {
      const p = at(PLACES, r);
      return { name: `${p} College`, shortName: p };
    },
  ],
  tech: [
    (r) => {
      const p = at(PLACES, r);
      return { name: `${p} Institute of Technology`, shortName: `${p} Tech` };
    },
    (r) => {
      const g = at(REGIONS, r);
      return { name: `${g} Polytechnic University`, shortName: `${short(g)} Poly` };
    },
  ],
};

function generate(type: UniversityType, seed: string, salt: number): University {
  let n = salt * 100;
  const r = () => seededFloat(seed, n++);
  const { name, shortName } = at(PATTERNS[type], r)(r);
  return { type, name, shortName, mascot: at(MASCOTS, r), colors: at(COLORS, r), tuitionFactor: UNIVERSITY_TYPES[type].tuitionFactor, pitch: UNIVERSITY_TYPES[type].summary };
}

/** One offer of each type, in a fixed order, with no two offers sharing a short name. */
export function universityOffers(seed: string): University[] {
  const offers: University[] = [];
  (["public", "private", "tech"] as const).forEach((type, i) => {
    let salt = i;
    let u = generate(type, seed, salt);
    while (offers.some((o) => o.shortName === u.shortName) && salt < i + 30) u = generate(type, seed, (salt += 3));
    offers.push(u);
  });
  return offers;
}

/** Saves made before offers existed went to Ashgrove; they keep it, at the old tuition. */
export const LEGACY_UNIVERSITY: University = {
  type: "public",
  name: "Ashgrove University",
  shortName: "Ashgrove",
  mascot: "Ospreys",
  colors: "navy and gold",
  tuitionFactor: 1,
  pitch: UNIVERSITY_TYPES.public.summary,
};

/** Flattened into character flags, which persist with the save. */
export function universityFlags(u: University): Flags {
  return { uniType: u.type, uniName: u.name, uniShort: u.shortName, uniMascot: u.mascot, uniColors: u.colors, uniTuition: u.tuitionFactor };
}

export function universityOf(state: GameState): University {
  const f = state.character.flags;
  if (typeof f.uniName !== "string") return LEGACY_UNIVERSITY;
  const type = (["public", "private", "tech"] as const).find((k) => k === f.uniType) ?? "public";
  return {
    type,
    name: f.uniName,
    shortName: String(f.uniShort ?? f.uniName),
    mascot: String(f.uniMascot ?? ""),
    colors: String(f.uniColors ?? ""),
    tuitionFactor: typeof f.uniTuition === "number" ? f.uniTuition : 1,
    pitch: UNIVERSITY_TYPES[type].summary,
  };
}
