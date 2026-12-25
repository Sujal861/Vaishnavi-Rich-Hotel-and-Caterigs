import {
  codeHash,
  istDate,
  newCard,
  newRewardCode,
  signCard,
  verifyCard,
  type CardData,
} from "./card";
import type { StampStore } from "./store";
import type { BusinessStatus, CardInfo, RedeemResult, StampReason, StampState } from "./types";

/** Response body shared by /api/stamp and /api/redeem. `card` is the new signed token. */
export interface CardPayload {
  ok: boolean;
  reason: StampReason | RedeemResult["reason"];
  state: StampState;
  card: string;
  redeemed_code?: string;
}

function cardInfo(card: CardData): CardInfo {
  return {
    card_no: card.n,
    stamps: card.s,
    status: card.st,
    completed_at: card.t,
    redeemed_at: null,
    redeem_code: card.st === "complete" ? card.c : null,
  };
}

async function currentState(
  store: StampStore,
  userKey: string,
  card: CardData,
  size: number,
  now: Date,
  business?: BusinessStatus,
): Promise<StampState> {
  const biz = business ?? (await store.businessStatus(now.toISOString()));
  const today = istDate(now);
  let last = "";
  try {
    last = await store.lastStampDate(userKey);
  } catch (error) {
    console.error("lastStampDate failed:", error);
  }
  return {
    business: biz,
    card: cardInfo(card),
    card_size: size,
    already_stamped_today: card.l === today || last === today,
    server_time: now.toISOString(),
  };
}

function pack(
  secret: string,
  card: CardData,
  ok: boolean,
  reason: CardPayload["reason"],
  state: StampState,
  redeemedCode?: string,
): CardPayload {
  const payload: CardPayload = { ok, reason, state, card: signCard(secret, card) };
  if (redeemedCode) payload.redeemed_code = redeemedCode;
  return payload;
}

/** Page load without a scan. Keeps the customer's card; makes a new one if none is valid. */
export async function loadCardState(
  store: StampStore,
  secret: string,
  cardToken: unknown,
  size: number,
  now: Date,
  userKey: string,
): Promise<CardPayload> {
  const card = verifyCard(secret, cardToken) ?? newCard(1);
  const state = await currentState(store, userKey, card, size, now);
  return pack(secret, card, false, "no_scan", state);
}

/** A scan with an old or wrong QR. No stamp, card unchanged. */
export async function expiredCardState(
  store: StampStore,
  secret: string,
  cardToken: unknown,
  size: number,
  now: Date,
  userKey: string,
): Promise<CardPayload> {
  const card = verifyCard(secret, cardToken) ?? newCard(1);
  const state = await currentState(store, userKey, card, size, now);
  return pack(secret, card, false, "qr_expired", state);
}

/**
 * A scan with a valid, fresh QR. The server checks, in order:
 * open now, not already stamped today, previous reward not pending, then
 * claims today's stamp date in the database and signs the updated card.
 */
export async function recordStamp(
  store: StampStore,
  secret: string,
  card: CardData,
  size: number,
  now: Date,
  userKey: string,
): Promise<CardPayload> {
  const business = await store.businessStatus(now.toISOString());
  const today = istDate(now);
  const safeSize = Math.max(1, size);

  const reject = async (reason: StampReason): Promise<CardPayload> => {
    const state = await currentState(store, userKey, card, safeSize, now, business);
    return pack(secret, card, false, reason, state);
  };

  if (!business.is_open) return reject("closed");
  if (card.l === today) return reject("already_stamped");
  if (card.st === "complete") return reject("pending_redemption");

  // Server-side gate: one stamp per customer per India date.
  let claimed = false;
  try {
    claimed = await store.claimStampDay(userKey, today);
  } catch (error) {
    console.error("claimStampDay failed:", error);
    throw error;
  }
  if (!claimed) return reject("already_stamped");

  let next: CardData = { ...card, s: card.s + 1, l: today };
  let completed = false;
  if (next.s >= safeSize) {
    next = { ...next, s: safeSize, st: "complete", c: newRewardCode(), t: now.toISOString() };
    completed = true;
  }

  const state = await currentState(store, userKey, next, safeSize, now, business);
  return pack(secret, next, true, completed ? "completed" : "stamped", state);
}

/**
 * Staff presses "Redeemed". The code is read from the signed card, so it
 * cannot be guessed or edited. Each reward code can be claimed only once.
 * The outcome is always a new card at 0 of 9.
 */
export async function redeemCard(
  store: StampStore,
  secret: string,
  cardToken: unknown,
  size: number,
  now: Date,
  userKey: string,
  codeInput: string | null,
): Promise<CardPayload> {
  const card = verifyCard(secret, cardToken) ?? newCard(1);
  const safeSize = Math.max(1, size);

  if (card.st !== "complete" || !card.c) {
    const state = await currentState(store, userKey, card, safeSize, now);
    return pack(secret, card, false, "not_found", state);
  }

  if (codeInput && codeInput.toUpperCase() !== card.c.toUpperCase()) {
    const state = await currentState(store, userKey, card, safeSize, now);
    return pack(secret, card, false, "invalid_code", state);
  }

  const claimed = await store.claimReward(codeHash(card.c), now.toISOString());
  const fresh = newCard(card.n + 1);
  const state = await currentState(store, userKey, fresh, safeSize, now);

  if (!claimed) {
    return pack(secret, fresh, false, "already_redeemed", state);
  }
  return pack(secret, fresh, true, "redeemed", state, card.c);
}
