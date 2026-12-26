import { NextResponse } from "next/server";
import { authConfigured, getNeonAuth } from "@/lib/neon/auth";
import { getSiteOrigin } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * Google sends the customer back here. Neon Auth adds a one-time verifier
 * parameter; exchanging it saves the session cookie, then we open /stamp.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = getSiteOrigin(request);
  const verifier = url.searchParams.get("neon_auth_session_verifier");
  const providerError = url.searchParams.get("error");

  if (providerError || !authConfigured()) {
    return NextResponse.redirect(new URL("/stamp?error=auth", origin), 303);
  }

  try {
    const auth = getNeonAuth();
    if (verifier) {
      type SessionArgs = Parameters<typeof auth.getSession>[0];
      const { data, error } = await auth.getSession({
        query: { neon_auth_session_verifier: verifier },
      } as unknown as SessionArgs);
      if (error || !data?.session) {
        console.error("Auth session exchange failed:", error?.message);
        return NextResponse.redirect(new URL("/stamp?error=auth", origin), 303);
      }
      return NextResponse.redirect(new URL("/stamp", origin), 303);
    }

    const { data } = await auth.getSession();
    if (!data?.session) {
      return NextResponse.redirect(new URL("/stamp?error=auth", origin), 303);
    }
    return NextResponse.redirect(new URL("/stamp", origin), 303);
  } catch (error) {
    console.error("GET /auth/callback failed:", error);
    return NextResponse.redirect(new URL("/stamp?error=auth", origin), 303);
  }
}
