"use client";
import { useMemo, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import type { CityMatch } from "@/content/cities";
import { ETHNICITIES, flagEmoji, type EthnicityKey, type IdentityInput } from "@/content/identity";
import { cn } from "@/lib/utils";
import { SearchSelect, type SearchOption } from "./search-select";

export interface CountryOption {
  code: string;
  name: string;
}

type CitiesModule = typeof import("@/content/cities");

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Nationality, optional cultural background, and hometown. All optional, independent of one
 * another, and never used to change gameplay.
 */
export function IdentityFields({ value, onChange, countries, error }: { value: IdentityInput; onChange: (v: IdentityInput) => void; countries: CountryOption[]; error?: string }) {
  const names = useMemo(() => Object.fromEntries(countries.map((c) => [c.code, c.name])), [countries]);
  const [showCulture, setShowCulture] = useState(value.ethnicities.length > 0);
  const [cities, setCities] = useState<CitiesModule | null>(null);
  const [customDraft, setCustomDraft] = useState<{ city: string; countryCode: string | null } | null>(value.hometown?.source === "custom" ? { city: value.hometown.city, countryCode: value.hometown.countryCode } : null);
  const set = (patch: Partial<IdentityInput>) => onChange({ ...value, ...patch });

  const countryOption = (code: string): SearchOption => ({ id: code, label: names[code] ?? code, prefix: flagEmoji(code), hint: code });
  const searchCountries = (q: string): SearchOption[] => {
    const f = fold(q.trim());
    const list = f ? countries.filter((c) => fold(c.name).startsWith(f) || fold(c.name).split(/[\s\-,.'()]+/).some((w) => w.startsWith(f)) || c.code.toLowerCase() === f) : countries;
    return list.map((c) => countryOption(c.code));
  };
  const loadCities = () => {
    if (!cities) void import("@/content/cities").then(setCities);
  };
  const searchHometowns = (q: string): SearchOption[] =>
    cities ? cities.searchCities(q, names).map((m: CityMatch) => ({ id: `${m.city}|${m.countryCode}`, label: `${m.city}, ${names[m.countryCode] ?? m.countryCode}`, prefix: flagEmoji(m.countryCode) })) : [];

  const toggleEthnicity = (k: EthnicityKey) => {
    const has = value.ethnicities.includes(k);
    let next = has ? value.ethnicities.filter((x) => x !== k) : [...value.ethnicities, k];
    // "Prefer not to say" stands alone.
    if (!has && k === "prefer_not_to_say") next = ["prefer_not_to_say"];
    else if (!has) next = next.filter((x) => x !== "prefer_not_to_say");
    const describing = next.includes("self_describe");
    set({ ethnicities: next as EthnicityKey[], ethnicitySelfDescribed: describing ? (value.ethnicitySelfDescribed ?? "") : null });
  };

  const hometownSelected: SearchOption | null = value.hometown ? { id: `${value.hometown.city}|${value.hometown.countryCode}`, label: `${value.hometown.city}, ${names[value.hometown.countryCode] ?? value.hometown.countryCode}`, prefix: flagEmoji(value.hometown.countryCode) } : null;

  return (
    <div className="space-y-6">
      <SearchSelect
        label="Nationality"
        placeholder="Search countries"
        selected={value.nationality ? countryOption(value.nationality) : null}
        search={searchCountries}
        onSelect={(o) => set({ nationality: o.id })}
        onClear={() => set({ nationality: null })}
      />

      <div>
        <button type="button" onClick={() => setShowCulture((s) => !s)} aria-expanded={showCulture} className="inline-flex items-center gap-1.5 text-[13.5px] text-ink-soft hover:text-ink">
          <ChevronDown aria-hidden className={cn("size-4 transition-transform", showCulture && "rotate-180")} />
          Cultural background <span className="text-muted">(optional)</span>
          {!showCulture && value.ethnicities.length > 0 && <span className="text-accent">· {value.ethnicities.length} chosen</span>}
        </button>
        {showCulture && (
          <fieldset className="mt-3">
            <legend className="sr-only">Cultural background</legend>
            <p className="mb-2 text-[12.5px] text-muted">Choose any that fit, or none. It appears on your profile and never changes how the game plays.</p>
            <div className="flex flex-wrap gap-2">
              {ETHNICITIES.map((e) => {
                const on = value.ethnicities.includes(e.key);
                return (
                  <button
                    key={e.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleEthnicity(e.key)}
                    className={cn("rounded-full border px-3 py-1.5 text-[13.5px]", on ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-soft hover:border-line-strong")}
                  >
                    {e.label}
                  </button>
                );
              })}
            </div>
            {value.ethnicities.includes("self_describe") && (
              <label className="mt-3 block max-w-sm">
                <span className="text-[13px] text-ink-soft">In your own words</span>
                <input
                  value={value.ethnicitySelfDescribed ?? ""}
                  maxLength={40}
                  onChange={(e) => set({ ethnicitySelfDescribed: e.target.value })}
                  className="mt-1 block w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-[15px] outline-none focus:border-accent"
                />
              </label>
            )}
          </fieldset>
        )}
      </div>

      <div className="space-y-3">
        {customDraft && !value.hometown ? (
          <div className="space-y-3 rounded-md border border-line p-3">
            <label className="block">
              <span className="text-[13px] text-ink-soft">Hometown</span>
              <input
                value={customDraft.city}
                maxLength={60}
                onChange={(e) => setCustomDraft({ ...customDraft, city: e.target.value })}
                className="mt-1 block w-full rounded-md border border-line-strong bg-surface px-3 py-2.5 text-[15px] outline-none focus:border-accent"
              />
            </label>
            <SearchSelect
              label="Country it's in"
              placeholder="Search countries"
              selected={customDraft.countryCode ? countryOption(customDraft.countryCode) : null}
              search={searchCountries}
              onSelect={(o) => {
                setCustomDraft({ ...customDraft, countryCode: o.id });
                if (customDraft.city.trim()) set({ hometown: { city: customDraft.city.trim(), countryCode: o.id, source: "custom" } });
              }}
              onClear={() => setCustomDraft({ ...customDraft, countryCode: null })}
            />
            <div className="flex gap-3 text-[13px]">
              <button
                type="button"
                disabled={!customDraft.city.trim() || !customDraft.countryCode}
                onClick={() => customDraft.countryCode && set({ hometown: { city: customDraft.city.trim(), countryCode: customDraft.countryCode, source: "custom" } })}
                className="text-accent hover:underline disabled:text-faint disabled:no-underline"
              >
                Use this hometown
              </button>
              <button type="button" onClick={() => setCustomDraft(null)} className="text-muted hover:text-ink">
                Search instead
              </button>
            </div>
          </div>
        ) : (
          <SearchSelect
            label="Hometown"
            placeholder="Search cities, e.g. Mumbai, Chicago, Lagos"
            selected={hometownSelected}
            search={searchHometowns}
            onFocus={loadCities}
            emptyText={cities ? "Not in our list yet." : "Loading cities…"}
            onSelect={(o) => {
              const [city, countryCode] = o.id.split("|") as [string, string];
              setCustomDraft(null);
              set({ hometown: { city, countryCode, source: "dataset" } });
            }}
            onClear={() => {
              setCustomDraft(null);
              set({ hometown: null });
            }}
            extra={(q, close) => (
              <button
                type="button"
                onClick={() => {
                  setCustomDraft({ city: q.trim().slice(0, 60), countryCode: null });
                  close();
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13.5px] text-accent hover:bg-sunken"
              >
                <Plus aria-hidden className="size-3.5" /> Add “{q.trim()}” as my hometown
              </button>
            )}
          />
        )}
        <p className="text-[12.5px] text-muted">Where you grew up. Your story takes you to Larkhaven either way.</p>
      </div>

      {error && (
        <p role="alert" className="text-[12.5px] text-negative">
          {error}
        </p>
      )}
    </div>
  );
}
