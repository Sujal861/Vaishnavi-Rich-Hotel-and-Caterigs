/**
 * In-app browsers (WhatsApp, Google app/Lens, Instagram, Android WebView, iOS
 * in-app webviews) block Google sign-in. Ask the customer to open the page in
 * Chrome or Safari instead.
 */
export function isInAppBrowser(userAgent: string | null | undefined): boolean {
  const ua = userAgent ?? "";
  if (!ua) return false;
  if (
    /WhatsApp|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|Twitter|LinkedInApp|Pinterest|Paytm|PhonePe|GoogleLens|GSA\/|GoogleApp|; wv\)|WebView/i.test(
      ua,
    )
  ) {
    return true;
  }
  // Android WebView without the `wv` token still shows "Version/x.x Chrome/".
  if (/Android/i.test(ua) && /Version\/\d/i.test(ua)) return true;
  // iOS app webviews have no Safari token. Real Safari, Chrome (CriOS), Firefox
  // (FxiOS) and Edge (EdgiOS) are fine.
  if (/iPhone|iPad|iPod/i.test(ua) && !/Safari\/|CriOS\/|FxiOS\/|EdgiOS\//i.test(ua)) {
    return true;
  }
  return false;
}

/** Android intent link that opens the URL in Chrome (falls back to the URL). */
export function chromeIntentUrl(url: string): string {
  const parsed = new URL(url);
  const rest = `${parsed.host}${parsed.pathname}${parsed.search}`;
  const scheme = parsed.protocol.replace(":", "");
  return `intent://${rest}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
}
