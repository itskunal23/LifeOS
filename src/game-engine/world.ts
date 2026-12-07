import { LOCATIONS, LOCATION_BY_KEY, type LocationDef } from "@/content/world";
import { activeCareers, isStudent } from "./state";
import type { GameState } from "./types";

const OFFICE_ORG: Record<string, string> = { lumen_office: "lumen", harrow_vale_office: "harrow_vale" };

/** Returns a reason when the player can't go somewhere, or null if they can. */
export function isLocationAvailable(state: GameState, key: string): string | null {
  const loc = LOCATION_BY_KEY[key];
  if (!loc) return "Unknown place.";
  if (loc.unlock === "graduated" && state.character.homeKey !== key) return "You don't live here.";
  if (key === "fenwick_hall" && !isStudent(state) && state.character.homeKey !== key) return "You've moved out of Wexler Hall.";
  const org = OFFICE_ORG[key];
  if (org && !activeCareers(state).some((c) => c.orgKey === org)) return `${loc.name} is badge access only. You'd need to work there.`;
  return null;
}

export function visibleLocations(state: GameState): (LocationDef & { locked: string | null })[] {
  return LOCATIONS.filter((l) => !(l.unlock === "graduated" && state.character.homeKey !== l.key))
    .filter((l) => !(l.key === "fenwick_hall" && state.character.homeKey !== "fenwick_hall"))
    .map((l) => ({ ...l, locked: isLocationAvailable(state, l.key) }));
}
