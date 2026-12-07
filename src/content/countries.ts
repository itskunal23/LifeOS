import "server-only";
import countries from "i18n-iso-countries";
import { countryName } from "./identity";

// ISO 3166-1 codes from a maintained dataset (i18n-iso-countries). Display names come from
// CLDR via countryName(). Server-only: the client receives the finished list as props.

// No permanent population, so not a nationality or hometown anyone holds.
const UNINHABITED = new Set(["AQ", "BV", "HM", "GS", "UM", "TF", "IO"]);

export interface CountryOption {
  code: string;
  name: string;
}

let cached: CountryOption[] | null = null;

export function countryList(): CountryOption[] {
  cached ??= Object.keys(countries.getAlpha2Codes())
    .filter((c) => !UNINHABITED.has(c))
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
  return cached;
}

export function isCountryCode(code: string): boolean {
  return !UNINHABITED.has(code) && countries.isValid(code);
}
