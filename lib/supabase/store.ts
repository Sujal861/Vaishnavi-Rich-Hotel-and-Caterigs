import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient } from "./admin";
import type {
  BusinessStatus,
  CounterConfig,
  OwnerSettings,
  OwnerSettingsResult,
} from "../types";
import type { StampStore } from "../store";

async function rpc<T>(client: SupabaseClient, name: string, params: Record<string, unknown>): Promise<T> {
  const { data, error } = await client.rpc(name, params);
  if (error) {
    throw new Error(`Database call ${name} failed: ${error.message}`);
  }
  if (data === null || data === undefined) {
    throw new Error(`Database call ${name} returned no data.`);
  }
  return data as T;
}

/** Production store. No customer cards or personal data live in the database. */
export class SupabaseStore implements StampStore {
  private db(): SupabaseClient {
    return getAdminClient();
  }

  businessStatus(nowIso: string): Promise<BusinessStatus> {
    return rpc<BusinessStatus>(this.db(), "app_business_status", { p_now: nowIso });
  }

  claimStampDay(userKey: string, dateIst: string): Promise<boolean> {
    return rpc<boolean>(this.db(), "app_claim_stamp_day", {
      p_user_key: userKey,
      p_date: dateIst,
    });
  }

  lastStampDate(userKey: string): Promise<string> {
    return rpc<string>(this.db(), "app_last_stamp_date", { p_user_key: userKey });
  }

  claimReward(hash: string, nowIso: string): Promise<boolean> {
    return rpc<boolean>(this.db(), "app_claim_reward", {
      p_code_hash: hash,
      p_now: nowIso,
    });
  }

  getCounterConfig(): Promise<CounterConfig> {
    return rpc<CounterConfig>(this.db(), "app_get_counter_config", {});
  }

  ownerGetSettings(): Promise<OwnerSettings> {
    return rpc<OwnerSettings>(this.db(), "app_owner_get_settings", {});
  }

  ownerSetHours(
    day: number,
    closed: boolean,
    openTime: string | null,
    closeTime: string | null,
  ): Promise<OwnerSettingsResult> {
    return rpc<OwnerSettingsResult>(this.db(), "app_owner_set_hours", {
      p_day: day,
      p_closed: closed,
      p_open_time: openTime,
      p_close_time: closeTime,
    });
  }

  ownerSetHoliday(
    date: string,
    label: string,
    closed: boolean,
    openTime: string | null,
    closeTime: string | null,
  ): Promise<OwnerSettingsResult> {
    return rpc<OwnerSettingsResult>(this.db(), "app_owner_set_holiday", {
      p_date: date,
      p_label: label,
      p_closed: closed,
      p_open_time: openTime,
      p_close_time: closeTime,
    });
  }

  ownerDeleteHoliday(date: string): Promise<OwnerSettingsResult> {
    return rpc<OwnerSettingsResult>(this.db(), "app_owner_delete_holiday", { p_date: date });
  }
}
