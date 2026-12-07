import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the Supabase session cookie on every request and keeps signed-out visitors
// out of /play. Authorization of data itself is enforced by RLS and the server actions.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        if (headers) for (const [k, v] of Object.entries(headers)) response.headers.set(k, v);
      },
    },
  });
  // getClaims verifies the JWT locally (no Auth round trip) and still refreshes the session.
  // This is only a routing gate: data access re-checks with getUser() and RLS.
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const data = { user: claims?.sub ? { is_anonymous: claims.is_anonymous === true } : null };
  const path = request.nextUrl.pathname;
  if (!data.user && (path.startsWith("/play") || path.startsWith("/settings") || path === "/save" || path === "/unlock")) {
    const to = request.nextUrl.clone();
    to.pathname = "/signin";
    to.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(to);
  }
  if (data.user?.is_anonymous && path === "/signup") {
    const to = request.nextUrl.clone();
    to.pathname = "/save";
    to.search = "";
    return NextResponse.redirect(to);
  }
  if (data.user && !data.user.is_anonymous && (path === "/signin" || path === "/signup" || path === "/save")) {
    const to = request.nextUrl.clone();
    to.pathname = "/play";
    to.search = "";
    return NextResponse.redirect(to);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
