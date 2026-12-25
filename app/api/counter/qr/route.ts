import { NextResponse } from "next/server";
import { getNow } from "@/lib/clock";
import { isOwner, ownerConfigured } from "@/lib/owner-auth";
import { makeQrSvg, qrToken, qrWindow } from "@/lib/qr";
import { getSiteOrigin } from "@/lib/site";
import { ConfigError, getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Counter QR. Rotates every 60 seconds. Owner session only. */
export async function GET(request: Request) {
  if (!ownerConfigured()) {
    return NextResponse.json(
      { ok: false, error: "owner_not_configured", message: "Set OWNER_PASSCODE on the server." },
      { status: 503 },
    );
  }
  if (!(await isOwner())) {
    return NextResponse.json({ ok: false, error: "owner_auth_required" }, { status: 401 });
  }

  try {
    const store = await getStore();
    const config = await store.getCounterConfig();
    const now = getNow(request);
    const window = qrWindow(now, config.qr_window_seconds);
    const token = qrToken(config.qr_secret, window);
    const url = `${getSiteOrigin(request)}/stamp?t=${token}`;
    const svg = await makeQrSvg(url);
    const expiresAt = new Date((window + 1) * config.qr_window_seconds * 1000).toISOString();

    return NextResponse.json(
      {
        ok: true,
        token,
        url,
        svg,
        expiresAt,
        windowSeconds: config.qr_window_seconds,
        now: now.toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ConfigError) {
      return NextResponse.json(
        { ok: false, error: "not_configured", message: error.message },
        { status: 503 },
      );
    }
    console.error("GET /api/counter/qr failed:", error);
    return NextResponse.json({ ok: false, error: "server_error" }, { status: 500 });
  }
}
