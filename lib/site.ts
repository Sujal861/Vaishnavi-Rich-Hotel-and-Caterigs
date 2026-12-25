/** Public origin of this site, used for QR links and OAuth redirects. */
export function getSiteOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const headers = request.headers;
  const proto = (headers.get("x-forwarded-proto") ?? "http").split(",")[0].trim() || "http";
  const host =
    (headers.get("x-forwarded-host") ?? headers.get("host") ?? "127.0.0.1:3000")
      .split(",")[0]
      .trim() || "127.0.0.1:3000";
  return `${proto}://${host}`;
}
