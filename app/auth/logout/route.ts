import { NextResponse } from "next/server";
import { authConfigured, getNeonAuth } from "@/lib/neon/auth";
import { getSiteOrigin } from "@/lib/site";
import { isTestMode } from "@/lib/store";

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
    if (authConfigured()) {
      await getNeonAuth().signOut();
    }
  } catch (error) {
    console.error("POST /auth/logout failed:", error);
  }
  return NextResponse.redirect(new URL("/stamp", origin), 303);
}
