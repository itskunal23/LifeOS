"use client";
import { useEffect } from "react";
import { polyfillCountryFlagEmojis } from "country-flag-emoji-polyfill";

/**
 * Windows draws flag emoji as two letters. On platforms like that, this registers a
 * self-hosted flag-only font (Twemoji, CC-BY 4.0). Its unicode-range means it's only
 * downloaded when a flag is on screen. Other platforms do nothing.
 */
export function FlagPolyfill() {
  useEffect(() => {
    polyfillCountryFlagEmojis("Twemoji Country Flags", "/fonts/TwemojiCountryFlags.woff2");
  }, []);
  return null;
}
