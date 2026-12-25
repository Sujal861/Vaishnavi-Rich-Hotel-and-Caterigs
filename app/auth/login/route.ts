import { NextResponse } from "next/server";
import { getSiteOrigin } from "@/lib/site";
import { isTestMode, supabaseConfigured } from "@/lib/store";
import { createRouteSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

/** Starts Google sign-in. Keeps the scanned QR token in a short cookie. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = getSiteOrigin(request);
  const token = url.searchParams.get("token") ?? "";
  const scanToken = TOKEN_PATTERN.test(token) ? token : null;

  if (isTestMode()) {
    return NextResponse.redirect(new URL("/stamp", origin), 303);
  }

  if (!supabaseConfigured()) {
    return NextResponse.redirect(new URL("/stamp?error=setup", origin), 303);
  }

  try {
    const { supabase, apply } = await createRouteSupabase();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/auth/callback`,
        queryParams: { prompt: "select_account" },
      },
    });

    if (error || !data?.url) {
      return NextResponse.redirect(new URL("/stamp?error=auth", origin), 303);
    }

    const response = apply(NextResponse.redirect(data.url, 303));
    if (scanToken) {
      response.cookies.set("pending_scan", scanToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 900,
      });
    }
    return response;
  } catch (error) {
    console.error("GET /auth/login failed:", error);
    return NextResponse.redirect(new URL("/stamp?error=auth", origin), 303);
  }
}
