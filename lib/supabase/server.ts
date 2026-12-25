import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Supabase client for Server Components, Server Actions and Route Handlers. */
export async function createSupabaseServer() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Supabase URL or anon key is not set.");
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot set cookies. Route handlers can.
        }
      },
    },
  });
}

/**
 * Same client, but collects cookies in memory so a Route Handler can attach
 * them to the exact redirect response it returns.
 */
export async function createRouteSupabase() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Supabase URL or anon key is not set.");
  }

  const jar = new Map<string, { name: string; value: string; options?: CookieOptions }>();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
        for (const cookie of cookiesToSet) {
          jar.set(cookie.name, cookie);
        }
      },
    },
  });

  function apply<T extends Response>(response: T): T {
    for (const { name, value, options } of jar.values()) {
      // NextResponse supports .cookies.set; plain Response does not.
      const target = response as T & {
        cookies?: { set: (n: string, v: string, o?: CookieOptions) => void };
      };
      target.cookies?.set(name, value, options);
    }
    return response;
  }

  return { supabase, apply };
}
