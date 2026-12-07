import { redirect } from "next/navigation";
import { sheetHref } from "@/lib/sheets";

// Kept so old links and bookmarks land on the dashboard with this sheet open.
export default async function Page({ params, searchParams }: { params: Promise<{ saveId: string }>; searchParams: Promise<{ p?: string }> }) {
  const { saveId } = await params;
  const { p } = await searchParams;
  redirect(sheetHref(saveId, "people", typeof p === "string" ? { p } : {}));
}
