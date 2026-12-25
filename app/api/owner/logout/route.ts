import { NextResponse } from "next/server";
import { clearOwnerCookie } from "@/lib/owner-auth";

export const dynamic = "force-dynamic";

export async function POST() {
  await clearOwnerCookie();
  return NextResponse.json({ ok: true });
}
