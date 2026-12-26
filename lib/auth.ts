import { cookies } from "next/headers";
import { authConfigured, getNeonAuth } from "./neon/auth";
import { isTestMode } from "./store";
import type { AuthUser } from "./types";

/** Current signed-in customer, using the Neon Auth session cookie or the test cookie. */
export async function getAuthUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();

  if (isTestMode()) {
    const raw = cookieStore.get("vr_test_user")?.value;
    if (!raw) return null;
    try {
      const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<AuthUser>;
      if (parsed && typeof parsed.id === "string" && typeof parsed.email === "string") {
        return {
          id: parsed.id,
          email: parsed.email,
          name: typeof parsed.name === "string" && parsed.name.trim() ? parsed.name : parsed.email.split("@")[0],
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  if (!authConfigured()) return null;

  try {
    const { data, error } = await getNeonAuth().getSession();
    if (error || !data?.user) return null;

    const user = data.user as { id: string; email?: string | null; name?: string | null };
    const email = user.email ?? "";
    const name = (user.name ?? "").trim();
    return {
      id: user.id,
      email,
      name: name || email.split("@")[0] || "Guest",
    };
  } catch {
    return null;
  }
}
