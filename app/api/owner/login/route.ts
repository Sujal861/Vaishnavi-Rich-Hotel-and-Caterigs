import { NextResponse } from "next/server";
import { checkPasscode, ownerConfigured, setOwnerCookie } from "@/lib/owner-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!ownerConfigured()) {
    return NextResponse.json(
      { ok: false, error: "owner_not_configured", message: "Set OWNER_PASSCODE on the server." },
      { status: 503 },
    );
  }

  let passcode: unknown = null;
  try {
    const body = (await request.json()) as { passcode?: unknown };
    passcode = body?.passcode ?? null;
  } catch {
    passcode = null;
  }

  if (!checkPasscode(passcode)) {
    return NextResponse.json({ ok: false, error: "wrong_passcode" }, { status: 401 });
  }

  await setOwnerCookie();
  return NextResponse.json({ ok: true });
}
