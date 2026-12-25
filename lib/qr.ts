import crypto from "node:crypto";
import QRCode from "qrcode";

/**
 * The one counter QR token: 16 characters, HMAC-SHA256. It never changes.
 * The server checks the time and the rules when the customer scans.
 */
export function counterToken(secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update("vr-counter")
    .digest("base64url")
    .slice(0, 16);
}

/** Accept only the real counter token. Made-up tokens are rejected. */
export function verifyCounterToken(secret: string, token: string): boolean {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(counterToken(secret));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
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
