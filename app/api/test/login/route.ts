import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isTestMode } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Test-only Google stand-in. Enabled only with STAMP_TEST_MODE=1. */
export async function POST(request: Request) {
  if (!isTestMode()) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  let body: { email?: unknown; name?: unknown } = {};
  try {
    body = (await request.json()) as { email?: unknown; name?: unknown };
  } catch {
    body = {};
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !email.includes("@")) {
    return NextResponse.json({ ok: false, error: "invalid_email" }, { status: 400 });
  }
  const name =
    (typeof body.name === "string" && body.name.trim()) || email.split("@")[0];

  const hash = crypto.createHash("sha256").update(email).digest("hex");
  const id = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
  const user = { id, email, name };

  const { getTestStore } = await import("@/lib/test-store");
  await getTestStore().ensureUser(user);

  const response = NextResponse.json({ ok: true, user });
  response.cookies.set("vr_test_user", Buffer.from(JSON.stringify(user)).toString("base64url"), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
