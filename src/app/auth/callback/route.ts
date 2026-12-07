import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Exchanges an email-confirmation code for a session, then sends the player in. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    const next = searchParams.get("next");
    const to = next === "/settings" ? "/settings" : "/play";
    if (!error) return NextResponse.redirect(`${origin}${to}`);
  }
  return NextResponse.redirect(`${origin}/signin?error=callback`);
}
