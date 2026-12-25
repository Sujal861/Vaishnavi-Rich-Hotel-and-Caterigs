import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { userDayKey } from "@/lib/card";
import { getNow } from "@/lib/clock";
import { redeemCard } from "@/lib/stamp-service";
import { ConfigError, getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Staff presses "Redeemed". The code comes from the customer's signed card,
 * so it cannot be edited. Each reward code can be redeemed only once.
 * The outcome is always a new card at 0 of 9, signed and kept on the phone.
 */
export async function POST(request: Request) {
  let body: { card?: unknown; code?: unknown } = {};
  try {
    body = (await request.json()) as { card?: unknown; code?: unknown };
  } catch {
    body = {};
  }
  const cardInput = typeof body?.card === "string" ? body.card.slice(0, 4000) : null;
  const code =
    typeof body?.code === "string" && body.code.trim()
      ? body.code.trim().toUpperCase().slice(0, 40)
      : null;

  let user = null;
  try {
    user = await getAuthUser();
  } catch {
    user = null;
  }
  if (!user) {
    return NextResponse.json({ ok: false, error: "auth_required" }, { status: 401 });
  }

  try {
    const store = await getStore();
    const config = await store.getCounterConfig();
    const secret = config.qr_secret;
    const size = config.card_size || 9;
    const userKey = userDayKey(secret, user.id);
    const payload = await redeemCard(
      store,
      secret,
      cardInput,
      size,
      getNow(request),
      userKey,
      code,
    );
    return NextResponse.json(
      { ...payload, user },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ConfigError) {
      return NextResponse.json(
        { ok: false, error: "not_configured", message: error.message },
        { status: 503 },
      );
    }
    console.error("POST /api/redeem failed:", error);
    return NextResponse.json({ ok: false, error: "server_error" }, { status: 500 });
  }
}
