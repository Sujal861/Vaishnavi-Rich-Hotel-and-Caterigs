import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient } from "./admin";
import type {
  CounterConfig,
  OwnerSettings,
  OwnerSettingsResult,
  RedeemResult,
  StampResult,
  StampState,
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

/** Production store. Every rule lives in Postgres functions (supabase/schema.sql). */
export class SupabaseStore implements StampStore {
  private db(): SupabaseClient {
    return getAdminClient();
  }

  getState(userId: string, nowIso: string): Promise<StampState> {
    return rpc<StampState>(this.db(), "app_state", { p_user_id: userId, p_now: nowIso });
  }

  recordStamp(userId: string, nowIso: string): Promise<StampResult> {
    return rpc<StampResult>(this.db(), "app_record_stamp", { p_user_id: userId, p_now: nowIso });
  }

  redeem(userId: string, code: string | null, nowIso: string): Promise<RedeemResult> {
    return rpc<RedeemResult>(this.db(), "app_redeem", {
      p_user_id: userId,
      p_code: code,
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
