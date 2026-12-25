import { readFileSync } from "node:fs";
import path from "node:path";
import type {
  BusinessStatus,
  CounterConfig,
  OwnerSettings,
  OwnerSettingsResult,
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
  businessStatus(nowIso: string): Promise<BusinessStatus> {
    return call<BusinessStatus>("select public.app_business_status($1::timestamptz) as r", [nowIso]);
  }

  claimStampDay(userKey: string, dateIst: string): Promise<boolean> {
    return call<boolean>("select public.app_claim_stamp_day($1::text, $2::date) as r", [
      userKey,
      dateIst,
    ]);
  }

  lastStampDate(userKey: string): Promise<string> {
    return call<string>("select public.app_last_stamp_date($1::text) as r", [userKey]);
  }

  claimReward(hash: string, nowIso: string): Promise<boolean> {
    return call<boolean>("select public.app_claim_reward($1::text, $2::timestamptz) as r", [
      hash,
      nowIso,
    ]);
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
}

let testStore: PGliteStore | null = null;

export function getTestStore(): PGliteStore {
  if (!testStore) testStore = new PGliteStore();
  return testStore;
}
