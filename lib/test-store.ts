import { readFileSync } from "node:fs";
import path from "node:path";
import type {
  CounterConfig,
  OwnerSettings,
  OwnerSettingsResult,
  RedeemResult,
  StampResult,
  StampState,
} from "./types";
import type { StampStore } from "./store";

/**
 * Test-only store. It runs the real supabase/schema.sql functions in PGlite
 * (Postgres compiled to WebAssembly) so tests exercise the same SQL rules.
 * Enabled only when STAMP_TEST_MODE=1. Never enable this on Vercel.
 */

type PGliteDb = {
  exec(sql: string): Promise<unknown>;
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
};

let dbPromise: Promise<PGliteDb> | null = null;

async function getDb(): Promise<PGliteDb> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const { PGlite } = await import("@electric-sql/pglite");
      const db = new PGlite() as unknown as PGliteDb;
      await db.exec(`
        create schema if not exists auth;
        create table if not exists auth.users (
          id uuid primary key,
          email text,
          raw_user_meta_data jsonb
        );
      `);
      const schemaPath = path.join(process.cwd(), "supabase", "schema.sql");
      await db.exec(readFileSync(schemaPath, "utf8"));
      return db;
    })();
  }
  return dbPromise;
}

async function call<T>(sql: string, params: unknown[] = []): Promise<T> {
  const db = await getDb();
  const result = await db.query<{ r: T }>(sql, params);
  const value = result.rows[0]?.r;
  if (value === undefined) {
    throw new Error(`Test database returned no data for: ${sql}`);
  }
  return value;
}

class PGliteStore implements StampStore {
  getState(userId: string, nowIso: string): Promise<StampState> {
    return call<StampState>("select public.app_state($1, $2) as r", [userId, nowIso]);
  }

  recordStamp(userId: string, nowIso: string): Promise<StampResult> {
    return call<StampResult>("select public.app_record_stamp($1, $2) as r", [userId, nowIso]);
  }

  redeem(userId: string, code: string | null, nowIso: string): Promise<RedeemResult> {
    return call<RedeemResult>("select public.app_redeem($1, $2, $3) as r", [userId, code, nowIso]);
  }

  getCounterConfig(): Promise<CounterConfig> {
    return call<CounterConfig>("select public.app_get_counter_config() as r");
  }

  ownerGetSettings(): Promise<OwnerSettings> {
    return call<OwnerSettings>("select public.app_owner_get_settings() as r");
  }

  ownerSetHours(
    day: number,
    closed: boolean,
    openTime: string | null,
    closeTime: string | null,
  ): Promise<OwnerSettingsResult> {
    return call<OwnerSettingsResult>("select public.app_owner_set_hours($1, $2, $3, $4) as r", [
      day,
      closed,
      openTime,
      closeTime,
    ]);
  }

  ownerSetHoliday(
    date: string,
    label: string,
    closed: boolean,
    openTime: string | null,
    closeTime: string | null,
  ): Promise<OwnerSettingsResult> {
    return call<OwnerSettingsResult>("select public.app_owner_set_holiday($1, $2, $3, $4, $5) as r", [
      date,
      label,
      closed,
      openTime,
      closeTime,
    ]);
  }

  ownerDeleteHoliday(date: string): Promise<OwnerSettingsResult> {
    return call<OwnerSettingsResult>("select public.app_owner_delete_holiday($1) as r", [date]);
  }

  async ensureUser(user: { id: string; email: string; name: string }): Promise<void> {
    const db = await getDb();
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data)
       values ($1, $2, $3::jsonb)
       on conflict (id) do update set email = excluded.email, raw_user_meta_data = excluded.raw_user_meta_data`,
      [user.id, user.email, JSON.stringify({ full_name: user.name })],
    );
  }
}

let testStore: PGliteStore | null = null;

export function getTestStore(): PGliteStore {
  if (!testStore) testStore = new PGliteStore();
  return testStore;
}
