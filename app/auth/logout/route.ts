import { NextResponse } from "next/server";
import { getSiteOrigin } from "@/lib/site";
import { isTestMode } from "@/lib/store";
import { createRouteSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Sign out (used by the small "Sign out" button on /stamp). */
export async function POST(request: Request) {
  const origin = getSiteOrigin(request);

  if (isTestMode()) {
    const response = NextResponse.redirect(new URL("/stamp", origin), 303);
    response.cookies.set("vr_test_user", "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
    return response;
  }

  try {
    const { supabase, apply } = await createRouteSupabase();
    await supabase.auth.signOut();
    return apply(NextResponse.redirect(new URL("/stamp", origin), 303));
  } catch (error) {
    console.error("POST /auth/logout failed:", error);
    return NextResponse.redirect(new URL("/stamp", origin), 303);
  }
}
