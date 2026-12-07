// The game is one dashboard; everything else opens over it as a sheet named in the URL, so
// sheets survive reloads, work with the back button, and can be linked to from anywhere.
export const SHEETS = ["work", "people", "places", "life", "time"] as const;
export type SheetKey = (typeof SHEETS)[number];

export function isSheet(v: unknown): v is SheetKey {
  return typeof v === "string" && (SHEETS as readonly string[]).includes(v);
}

export function sheetHref(saveId: string, sheet: SheetKey, params: Record<string, string> = {}, hash?: string): string {
  const q = new URLSearchParams({ sheet, ...params });
  return `/play/${saveId}?${q.toString()}${hash ? `#${hash}` : ""}`;
}

// Kept out of the client sheet module: a server component importing a plain value from a
// "use client" file gets a reference, not the object.
export const SHEET_TITLE: Record<SheetKey, string> = { work: "School & work", people: "People", places: "Places", life: "My life", time: "Skip ahead" };
