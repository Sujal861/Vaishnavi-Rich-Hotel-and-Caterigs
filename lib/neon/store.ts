import { neon } from "@neondatabase/serverless";
import { ConfigError, type StampStore } from "../store";
import type {
  BusinessStatus,
  CounterConfig,
  OwnerSettings,
  OwnerSettingsResult,
} from "../types";

function db() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new ConfigError("DATABASE_URL is not configured.");
  }
  return neon(url);
}

async function rpc<T>(name: string, params: unknown[]): Promise<T> {
  const placeholders = params.map((_, i) => `$${i + 1}`).join(", ");
  const sql = `select public.${name}(${placeholders}) as r`;
  try {
    const rows = (await db().query(sql, params)) as { r: T }[];
    if (!rows.length || rows[0].r === null || rows[0].r === undefined) {
      throw new Error(`Database call ${name} returned no data.`);
    }
    return rows[0].r;
  } catch (error) {
    if (error instanceof ConfigError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Database call ${name} failed: ${message}`);
  }
}

/** Production store on Neon Postgres. No customer cards or personal data live here. */
export class NeonStore implements StampStore {
  businessStatus(nowIso: string): Promise<BusinessStatus> {
    return rpc<BusinessStatus>("app_business_status", [nowIso]);
  }

  claimStampDay(userKey: string, dateIst: string): Promise<boolean> {
    return rpc<boolean>("app_claim_stamp_day", [userKey, dateIst]);
  }

  lastStampDate(userKey: string): Promise<string> {
    return rpc<string>("app_last_stamp_date", [userKey]);
  }

  claimReward(hash: string, nowIso: string): Promise<boolean> {
    return rpc<boolean>("app_claim_reward", [hash, nowIso]);
  }

  getCounterConfig(): Promise<CounterConfig> {
    return rpc<CounterConfig>("app_get_counter_config", []);
  }

  ownerGetSettings(): Promise<OwnerSettings> {
    return rpc<OwnerSettings>("app_owner_get_settings", []);
  }

  ownerSetHours(
    day: number,
    closed: boolean,
    openTime: string | null,
    closeTime: string | null,
  ): Promise<OwnerSettingsResult> {
    return rpc<OwnerSettingsResult>("app_owner_set_hours", [day, closed, openTime, closeTime]);
  }

  ownerSetHoliday(
    date: string,
    label: string,
    closed: boolean,
    openTime: string | null,
    closeTime: string | null,
  ): Promise<OwnerSettingsResult> {
    return rpc<OwnerSettingsResult>("app_owner_set_holiday", [
      date,
      label,
      closed,
      openTime,
      closeTime,
    ]);
  }

  ownerDeleteHoliday(date: string): Promise<OwnerSettingsResult> {
    return rpc<OwnerSettingsResult>("app_owner_delete_holiday", [date]);
  }
}
