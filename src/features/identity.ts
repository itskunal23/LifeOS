import { countryName, ETHNICITY_LABEL, flagEmoji, hometownLabel, type EthnicityKey, type IdentityInput } from "@/content/identity";
import { identityOf } from "@/game-engine/identity";
import type { Character } from "@/game-engine/types";

export interface IdentityView {
  nationality: { code: string; name: string; flag: string } | null;
  hometown: string | null;
  /** Only what the player chose to share. Empty when they skipped it or preferred not to say. */
  culturalBackground: string[];
  /** The raw value, for the editor. */
  value: IdentityInput;
}

export function identityView(c: Character): IdentityView {
  const id = identityOf(c);
  const shared = id.ethnicities.includes("prefer_not_to_say")
    ? []
    : id.ethnicities
        .filter((e) => e !== "self_describe")
        .map((e) => ETHNICITY_LABEL[e as EthnicityKey] ?? e)
        .concat(id.ethnicitySelfDescribed ? [id.ethnicitySelfDescribed] : []);
  return {
    nationality: id.nationality ? { code: id.nationality, name: countryName(id.nationality), flag: flagEmoji(id.nationality) } : null,
    hometown: hometownLabel(id.hometown),
    culturalBackground: shared,
    value: { nationality: id.nationality, ethnicities: id.ethnicities as EthnicityKey[], ethnicitySelfDescribed: id.ethnicitySelfDescribed, hometown: id.hometown },
  };
}
