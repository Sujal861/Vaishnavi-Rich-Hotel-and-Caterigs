export type CardStatus = "active" | "complete" | "redeemed" | "none";

export interface BusinessStatus {
  is_open: boolean;
  close_at: string | null;
  next_open_at: string | null;
  today_label: string | null;
}

export interface CardInfo {
  card_no: number;
  stamps: number;
  status: CardStatus;
  completed_at: string | null;
  redeemed_at: string | null;
  redeem_code: string | null;
}

export interface StampState {
  business: BusinessStatus;
  card: CardInfo;
  card_size: number;
  already_stamped_today: boolean;
  server_time: string;
}

export type StampReason =
  | "stamped"
  | "completed"
  | "closed"
  | "already_stamped"
  | "pending_redemption"
  | "qr_expired"
  | "no_scan";

export interface StampResult {
  ok: boolean;
  reason: StampReason;
  state: StampState;
}

export interface RedeemResult {
  ok: boolean;
  reason: "redeemed" | "invalid_code" | "already_redeemed" | "not_found";
  state: StampState;
  redeemed_code?: string;
}

export interface OwnerHoursRow {
  day_of_week: number;
  is_closed: boolean;
  open_time: string;
  close_time: string;
}

export interface OwnerHolidayRow {
  holiday_date: string;
  label: string;
  is_closed: boolean;
  open_time: string | null;
  close_time: string | null;
}

export interface OwnerSettings {
  timezone: string;
  hours: OwnerHoursRow[];
  holidays: OwnerHolidayRow[];
}

export interface OwnerSettingsResult {
  ok: boolean;
  reason?: string;
  settings?: OwnerSettings;
}

export interface CounterConfig {
  qr_secret: string;
  qr_window_seconds: number;
  card_size: number;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}
