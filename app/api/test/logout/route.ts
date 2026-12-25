import { NextResponse } from "next/server";
import { isTestMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  if (!isTestMode()) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set("vr_test_user", "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
