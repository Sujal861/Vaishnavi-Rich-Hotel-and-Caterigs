import { cookies } from "next/headers";
import { isTestMode, supabaseConfigured } from "./store";
import { createSupabaseServer } from "./supabase/server";
import type { AuthUser } from "./types";

/** Current signed-in customer, using the Supabase session cookie or the test cookie. */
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

  if (!supabaseConfigured()) return null;

  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;

    const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
    const metaName =
      (typeof meta.full_name === "string" && meta.full_name.trim()) ||
      (typeof meta.name === "string" && meta.name.trim()) ||
      "";
    const email = data.user.email ?? "";
    return {
      id: data.user.id,
      email,
      name: metaName || email.split("@")[0] || "Guest",
    };
  } catch {
    return null;
  }
}
