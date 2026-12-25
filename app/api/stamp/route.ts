import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getNow } from "@/lib/clock";
import { verifyQrToken } from "@/lib/qr";
import { ConfigError, getStore, isTestMode } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * One call handles every visit to /stamp:
 * - no token: returns the customer's current card state
 * - valid token: prints one stamp (rules enforced on the server)
 * - old or wrong token: returns qr_expired
 * - not signed in: returns 401 with the Google sign-in link
 */
export async function POST(request: Request) {
  let body: { token?: unknown } = {};
  try {
    body = (await request.json()) as { token?: unknown };
  } catch {
    body = {};
  }

  const bodyToken =
    typeof body?.token === "string" && body.token.trim()
      ? body.token.trim().slice(0, 200)
      : null;

  const cookieStore = await cookies();
  const pendingToken = cookieStore.get("pending_scan")?.value ?? null;
  const token = bodyToken ?? pendingToken;
  const now = getNow(request);
  const nowIso = now.toISOString();

  let user = null;
  try {
    user = await getAuthUser();
  } catch {
    user = null;
  }

  if (!user) {
    const loginUrl = token ? `/auth/login?token=${encodeURIComponent(token)}` : "/auth/login";
    return NextResponse.json(
      {
        ok: false,
        error: "auth_required",
        loginUrl,
        tokenPresent: Boolean(token),
        server_time: nowIso,
      },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const store = await getStore();

    if (!token) {
      const state = await store.getState(user.id, nowIso);
      return NextResponse.json(
        { ok: false, reason: "no_scan", state, user },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const config = await store.getCounterConfig();
    const valid = verifyQrToken(config.qr_secret, token, now, config.qr_window_seconds);

    let response: NextResponse;
    if (!valid) {
      const state = await store.getState(user.id, nowIso);
      response = NextResponse.json({ ok: false, reason: "qr_expired", state, user });
    } else {
      const result = await store.recordStamp(user.id, nowIso);
      response = NextResponse.json({ ...result, user });
    }

    if (pendingToken && !bodyToken && !isTestMode()) {
      response.cookies.set("pending_scan", "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 0,
      });
    }
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (error instanceof ConfigError) {
      return NextResponse.json(
        { ok: false, error: "not_configured", message: error.message },
        { status: 503 },
      );
    }
    console.error("POST /api/stamp failed:", error);
    return NextResponse.json({ ok: false, error: "server_error" }, { status: 500 });
  }
}
