import { isTestMode } from "./store";

/**
 * Server time. In test mode only, tests can send x-test-now to move the clock.
 * The phone's clock is never trusted for stamp rules.
 */
export function getNow(request?: Request): Date {
  if (isTestMode() && request) {
    const raw = request.headers.get("x-test-now");
    if (raw) {
      const parsed = new Date(raw);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
  }
  return new Date();
}
