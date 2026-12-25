import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "vr_owner";

export function ownerPasscode(): string {
  return process.env.OWNER_PASSCODE?.trim() ?? "";
}

export function ownerConfigured(): boolean {
  return ownerPasscode().length > 0;
}

function sessionToken(passcode: string): string {
  return crypto.createHmac("sha256", passcode).update("vr-owner-session-v1").digest("hex");
}

export function checkPasscode(input: unknown): boolean {
  const expected = ownerPasscode();
  if (!expected) return false;
  if (typeof input !== "string") return false;
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function isOwner(): Promise<boolean> {
  const passcode = ownerPasscode();
  if (!passcode) return false;
  const stored = (await cookies()).get(COOKIE_NAME)?.value;
  if (!stored) return false;
  const expected = sessionToken(passcode);
  const a = Buffer.from(stored);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function setOwnerCookie(): Promise<void> {
  const passcode = ownerPasscode();
  if (!passcode) return;
  (await cookies()).set(COOKIE_NAME, sessionToken(passcode), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearOwnerCookie(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}
