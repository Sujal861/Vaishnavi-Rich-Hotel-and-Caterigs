import crypto from "node:crypto";
import QRCode from "qrcode";

/** 60-second time window number for a date. */
export function qrWindow(now: Date, windowSeconds = 60): number {
  return Math.floor(now.getTime() / 1000 / windowSeconds);
}

/** The rotating token for one window: 16 characters, HMAC-SHA256. */
export function qrToken(secret: string, window: number): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`vr-stamp:${window}`)
    .digest("base64url")
    .slice(0, 16);
}

/**
 * Accept only the current window and the one before it, so a QR shown just
 * before the 60-second change still works. Older QR codes are rejected.
 */
export function verifyQrToken(
  secret: string,
  token: string,
  now: Date,
  windowSeconds = 60,
): boolean {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return false;
  const current = qrWindow(now, windowSeconds);
  for (const candidate of [current, current - 1]) {
    const expected = qrToken(secret, candidate);
    const a = Buffer.from(token);
    const b = Buffer.from(expected);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
  }
  return false;
}

/** Server-side QR image. Returned as inline SVG, so no image library is needed. */
export async function makeQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 2,
    width: 512,
    color: { dark: "#073b1e", light: "#fffdf2" },
  });
}
