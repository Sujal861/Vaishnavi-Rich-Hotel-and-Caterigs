import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getNow } from "@/lib/clock";
import { ConfigError, getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Staff presses "Redeemed". A reward can be redeemed only once. */
export async function POST(request: Request) {
  let body: { code?: unknown } = {};
  try {
    body = (await request.json()) as { code?: unknown };
  } catch {
    body = {};
  }
  const code = typeof body?.code === "string" && body.code.trim() ? body.code.trim().slice(0, 40) : null;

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
    const nowIso = getNow(request).toISOString();
    const result = await store.redeem(user.id, code, nowIso);
    return NextResponse.json({ ...result, user }, { headers: { "Cache-Control": "no-store" } });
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
