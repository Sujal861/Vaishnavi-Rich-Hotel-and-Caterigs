import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { newCard, userDayKey, verifyCard } from "@/lib/card";
import { getNow } from "@/lib/clock";
import { verifyCounterToken } from "@/lib/qr";
import {
  expiredCardState,
  loadCardState,
  recordStamp,
  type CardPayload,
} from "@/lib/stamp-service";
import { ConfigError, getStore, isTestMode } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * One call handles every visit to /stamp. The card itself lives on the
 * customer's phone in a signed token (sent as `card`), so the database keeps
 * no card or personal data.
 * - no QR token: returns the customer's card state
 * - valid counter QR token (sent by the in-page scanner, or kept in the
 *   pending_scan cookie from Google sign-in): prints one stamp at once
 *   (rules checked at scan time)
 * - wrong QR token: returns qr_expired
 * - not signed in: returns 401 with the Google sign-in link
 */
export async function POST(request: Request) {
  let body: { token?: unknown; card?: unknown } = {};
  try {
    body = (await request.json()) as { token?: unknown; card?: unknown };
  } catch {
    body = {};
  }

  const bodyToken =
    typeof body?.token === "string" && body.token.trim()
      ? body.token.trim().slice(0, 200)
      : null;
  const cardInput = typeof body?.card === "string" ? body.card.slice(0, 4000) : null;

  const cookieStore = await cookies();
  const pendingToken = cookieStore.get("pending_scan")?.value ?? null;
  // A scan kept from Google sign-in prints the stamp as soon as the page loads.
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
    const config = await store.getCounterConfig();
    const secret = config.qr_secret;
    const size = config.card_size || 9;
    const userKey = userDayKey(secret, user.id);

    let payload: CardPayload;
    if (!token) {
      payload = await loadCardState(store, secret, cardInput, size, now, userKey);
    } else if (!verifyCounterToken(secret, token)) {
      payload = await expiredCardState(store, secret, cardInput, size, now, userKey);
    } else {
      const card = verifyCard(secret, cardInput) ?? newCard(1);
      payload = await recordStamp(store, secret, card, size, now, userKey);
    }

    const response = NextResponse.json({ ...payload, user });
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
