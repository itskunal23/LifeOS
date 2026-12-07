import { redirect } from "next/navigation";
import { sheetHref } from "@/lib/sheets";

// Kept so old links and bookmarks land on the dashboard with this sheet open.
export default async function Page({ params, searchParams }: { params: Promise<{ saveId: string }>; searchParams: Promise<{ at?: string }> }) {
  const { saveId } = await params;
  const { at } = await searchParams;
  redirect(sheetHref(saveId, "places", typeof at === "string" ? { at } : {}));
}
