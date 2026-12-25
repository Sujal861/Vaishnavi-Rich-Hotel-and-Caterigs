import { NextResponse } from "next/server";
import { getSiteOrigin } from "@/lib/site";
import { supabaseConfigured } from "@/lib/store";
import { createRouteSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Google sends the customer back here. Save the session, then open /stamp. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = getSiteOrigin(request);
  const code = url.searchParams.get("code");
  const providerError = url.searchParams.get("error");

  if (!code || providerError || !supabaseConfigured()) {
    return NextResponse.redirect(new URL("/stamp?error=auth", origin), 303);
  }

  try {
    const { supabase, apply } = await createRouteSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("Auth code exchange failed:", error.message);
      return NextResponse.redirect(new URL("/stamp?error=auth", origin), 303);
    }
    return apply(NextResponse.redirect(new URL("/stamp", origin), 303));
  } catch (error) {
    console.error("GET /auth/callback failed:", error);
    return NextResponse.redirect(new URL("/stamp?error=auth", origin), 303);
  }
}
