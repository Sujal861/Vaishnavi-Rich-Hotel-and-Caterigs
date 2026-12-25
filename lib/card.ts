import crypto from "node:crypto";

/**
 * The stamp card lives on the customer's phone, inside a signed token.
 * The server signs it with a secret that never leaves the server, so the
 * customer cannot add stamps or edit the card.
 */
export interface CardData {
  /** Card number: 1, 2, 3 ... */
  n: number;
  /** Stamp count on this card. */
  s: number;
  /** active = collecting stamps, complete = reward ready. */
  st: "active" | "complete";
  /** Last stamp date in India time (YYYY-MM-DD), or null. */
  l: string | null;
  /** Reward code when the card is complete. */
  c: string | null;
  /** Time the card was completed (ISO), or null. */
  t: string | null;
}

const TOKEN_VERSION = 1;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQR";

export function newCard(cardNo = 1): CardData {
  return { n: Math.max(1, Math.trunc(cardNo)), s: 0, st: "active", l: null, c: null, t: null };
}

/** India date (Asia/Kolkata, UTC+5:30, no daylight saving) as YYYY-MM-DD. */
export function istDate(now: Date): string {
  return new Date(now.getTime() + (5 * 60 + 30) * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Opaque key for the one-stamp-per-day check. It is a one-way HMAC of the
 * sign-in account id, so the database never holds a name, email or phone.
 */
export function userDayKey(secret: string, userId: string): string {
  return crypto.createHmac("sha256", secret).update(`vr-user:${userId}`).digest("hex").slice(0, 32);
}

/** Reward code: VR + 6 letters. No I, O, 0 or 1, so staff read it easily. */
export function newRewardCode(): string {
  let code = "VR";
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

/** One-way hash of a reward code, stored when staff press "Redeemed". */
export function codeHash(code: string): string {
  return crypto.createHash("sha256").update(`vr-reward:${code.toUpperCase()}`).digest("hex");
}

function signature(secret: string, payload: string): string {
  return crypto.createHmac("sha256", secret).update(`vr-card:${payload}`).digest("base64url");
}

/** Sign a card into a compact token the phone can keep in localStorage. */
export function signCard(secret: string, card: CardData): string {
  const payload = Buffer.from(JSON.stringify({ v: TOKEN_VERSION, ...card }), "utf8").toString(
    "base64url",
  );
  return `${payload}.${signature(secret, payload)}`;
}

/** Return the card only when the signature and the shape are both valid. */
export function verifyCard(secret: string, token: unknown): CardData | null {
  if (typeof token !== "string" || token.length < 20 || token.length > 4000) return null;
  const dot = token.indexOf(".");
  if (dot <= 0 || token.indexOf(".", dot + 1) !== -1) return null;

  const payload = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(signature(secret, payload));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;

  try {
    const raw = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;
    if (!raw || raw.v !== TOKEN_VERSION) return null;

    const { n, s, st, l, c, t } = raw;
    if (!Number.isInteger(n) || (n as number) < 1 || (n as number) > 1_000_000) return null;
    if (!Number.isInteger(s) || (s as number) < 0 || (s as number) > 1000) return null;
    if (st !== "active" && st !== "complete") return null;
    if (l !== null && (typeof l !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(l))) return null;
    if (c !== null && (typeof c !== "string" || !/^VR[A-R]{6}$/.test(c))) return null;
    if (t !== null && typeof t !== "string") return null;
    if (st === "complete" && (!c || !t)) return null;
    if (st === "active" && (c !== null || t !== null)) return null;

    return { n: n as number, s: s as number, st, l, c, t };
  } catch {
    return null;
  }
}
