// The game is one page. Each tab (and the Skip ahead sheet) is named in the URL, so it
// survives reloads, works with the back button, and can be linked to from anywhere.
// The keys predate the tab names and are kept so old links still work.
export const SHEETS = ["work", "people", "places", "life", "time"] as const;
export type SheetKey = (typeof SHEETS)[number];

/** Sections shown in place of Today, with the tab bar still on screen. `time` is a modal sheet. */
export const TABS = ["places", "people", "work", "life"] as const satisfies readonly SheetKey[];

export function isSheet(v: unknown): v is SheetKey {
  return typeof v === "string" && (SHEETS as readonly string[]).includes(v);
}

export function isTab(v: unknown): v is (typeof TABS)[number] {
  return typeof v === "string" && (TABS as readonly string[]).includes(v);
}

export function sheetHref(saveId: string, sheet: SheetKey, params: Record<string, string> = {}, hash?: string): string {
  const q = new URLSearchParams({ sheet, ...params });
  return `/play/${saveId}?${q.toString()}${hash ? `#${hash}` : ""}`;
}

// Kept out of the client sheet module: a server component importing a plain value from a
// "use client" file gets a reference, not the object.
export const SHEET_TITLE: Record<SheetKey, string> = { work: "Career", people: "People", places: "Explore", life: "My Life", time: "Skip ahead" };
