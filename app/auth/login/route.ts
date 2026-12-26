import { NextResponse } from "next/server";
import { authConfigured, getNeonAuth } from "@/lib/neon/auth";
import { getSiteOrigin } from "@/lib/site";
import { isTestMode } from "@/lib/store";

export const dynamic = "force-dynamic";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

/** Starts Google sign-in with Neon Auth. Keeps the scanned QR token in a short cookie. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = getSiteOrigin(request);
  const token = url.searchParams.get("token") ?? "";
  const scanToken = TOKEN_PATTERN.test(token) ? token : null;

  if (isTestMode()) {
    return NextResponse.redirect(new URL("/stamp", origin), 303);
  }

  if (!authConfigured()) {
    return NextResponse.redirect(new URL("/stamp?error=setup", origin), 303);
  }

  try {
    const { data, error } = await getNeonAuth().signIn.social({
      provider: "google",
      callbackURL: `${origin}/auth/callback`,
    });
    const target = (data as { url?: string } | null)?.url;
    if (error || !target) {
      console.error("Google sign-in start failed:", error);
      return NextResponse.redirect(new URL("/stamp?error=auth", origin), 303);
    }

    const response = NextResponse.redirect(target, 303);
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
