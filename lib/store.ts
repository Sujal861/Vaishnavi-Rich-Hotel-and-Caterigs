import type {
  BusinessStatus,
  CounterConfig,
  OwnerSettings,
  OwnerSettingsResult,
} from "./types";

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

/**
 * Small server-side store. No customer cards or personal data live here.
 * Only shop settings, the one-per-day stamp gate and used reward hashes.
 */
export interface StampStore {
  businessStatus(nowIso: string): Promise<BusinessStatus>;
  /** True only when this customer has no stamp for this India date yet. */
  claimStampDay(userKey: string, dateIst: string): Promise<boolean>;
  /** Last stamp date as 'YYYY-MM-DD', or '' if none. */
  lastStampDate(userKey: string): Promise<string>;
  /** True only the first time this reward code hash is claimed. */
  claimReward(codeHash: string, nowIso: string): Promise<boolean>;
  getCounterConfig(): Promise<CounterConfig>;
  ownerGetSettings(): Promise<OwnerSettings>;
  ownerSetHours(
    day: number,
    closed: boolean,
    openTime: string | null,
    closeTime: string | null,
  ): Promise<OwnerSettingsResult>;
  ownerSetHoliday(
    date: string,
    label: string,
    closed: boolean,
    openTime: string | null,
    closeTime: string | null,
  ): Promise<OwnerSettingsResult>;
  ownerDeleteHoliday(date: string): Promise<OwnerSettingsResult>;
}

export function isTestMode(): boolean {
  return process.env.STAMP_TEST_MODE === "1";
}

export function neonConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL &&
      process.env.NEON_AUTH_BASE_URL &&
      process.env.NEON_AUTH_COOKIE_SECRET,
  );
}

let storePromise: Promise<StampStore> | null = null;

export async function getStore(): Promise<StampStore> {
  if (isTestMode()) {
    if (!storePromise) {
      storePromise = import("./test-store").then((mod) => mod.getTestStore());
    }
    return storePromise;
  }

  if (!neonConfigured()) {
    throw new ConfigError(
      "Neon is not configured. Set DATABASE_URL, NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET.",
    );
  }

  if (!storePromise) {
    storePromise = import("./neon/store").then((mod) => new mod.NeonStore());
  }
  return storePromise;
}
