import { createNeonAuth } from "@neon/auth/next/server";

type NeonAuth = ReturnType<typeof createNeonAuth>;

let authInstance: NeonAuth | null = null;

/** True when the Neon database and Neon Auth keys are set. */
export function authConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL &&
      process.env.NEON_AUTH_BASE_URL &&
      process.env.NEON_AUTH_COOKIE_SECRET,
  );
}

/** Server-side Neon Auth (Managed Better Auth) for route handlers. */
export function getNeonAuth(): NeonAuth {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!baseUrl || !secret) {
    throw new Error("NEON_AUTH_BASE_URL or NEON_AUTH_COOKIE_SECRET is not set.");
  }
  if (!authInstance) {
    authInstance = createNeonAuth({
      baseUrl,
      cookies: { secret },
      logLevel: "error",
    });
  }
  return authInstance;
}
