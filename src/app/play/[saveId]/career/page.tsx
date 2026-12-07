import { redirect } from "next/navigation";
import { sheetHref } from "@/lib/sheets";

// Kept so old links and bookmarks land on the dashboard with this sheet open.
export default async function Page({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params;
  redirect(sheetHref(saveId, "work"));
}
