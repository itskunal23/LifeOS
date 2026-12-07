import { countryName, hometownLabel } from "@/content/identity";
import type { Character, CharacterIdentity } from "./types";

export const NO_IDENTITY: CharacterIdentity = { nationality: null, ethnicities: [], ethnicitySelfDescribed: null, hometown: null };

/** A character's identity with defaults for older saves. */
export function identityOf(c: Character): CharacterIdentity {
  return c.identity ?? NO_IDENTITY;
}

/**
 * The opening line of a new life. It only mentions the hometown if the player chose one.
 * The hometown is backstory; the life itself happens in Larkhaven.
 */
export function originSentence(c: Character): string | null {
  const where = hometownLabel(identityOf(c).hometown);
  return where ? `You grew up in ${where}, and now you've moved to Larkhaven to start university.` : null;
}

/**
 * Optional context a narrative provider may use to phrase text. It holds only what the player
 * chose to share about where they're from. Cultural background is deliberately left out, and
 * providers must not infer anything (personality, money, family, language, religion) from it.
 */
export interface NarrativeContext {
  firstName: string;
  pronouns: Character["pronouns"];
  nationality: string | null;
  hometown: string | null;
}

export function narrativeContextOf(c: Character): NarrativeContext {
  const id = identityOf(c);
  return {
    firstName: c.firstName,
    pronouns: c.pronouns,
    nationality: id.nationality ? countryName(id.nationality) : null,
    hometown: hometownLabel(id.hometown),
  };
}
