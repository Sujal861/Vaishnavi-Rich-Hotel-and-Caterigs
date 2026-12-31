"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  countLabel,
  formatCloseTime,
  formatIstDate,
  formatIstTime,
  formatIstWeekday,
  formatNextOpen,
  greetingKey,
  istParts,
  mealKey,
} from "@/lib/format";
import { chromeIntentUrl, isInAppBrowser } from "@/lib/browser";
import { STRINGS, type Lang } from "@/lib/i18n";
import { hasPendingSound, playStampSound, unlockAudio } from "@/lib/sound";
import QrScanner from "./QrScanner";
import ScanQrButton from "./ScanQrButton";
import StampingPress from "./StampingPress";
import type { AuthUser, StampState } from "@/lib/types";

type Phase = "loading" | "signed_out" | "ready" | "error" | "config" | "open_browser";
type Notice = "none" | "added" | "already" | "expired" | "closed" | "redeemed";

/** The counter QR holds https://<site>/stamp?t=<token>. Read the token from it. */
function tokenFromQr(text: string): string | null {
  const raw = text.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!/\/stamp\/?$/.test(url.pathname)) return null;
    const token = url.searchParams.get("t");
    return token && /^[A-Za-z0-9_-]{16,64}$/.test(token) ? token : null;
  } catch {
    return null;
  }
}

/** The signed card lives in this phone's localStorage, not on the server. */
const CARD_KEY = "vr_card";

function readCardToken(): string | null {
  try {
    const value = window.localStorage.getItem(CARD_KEY);
    return value && value.length <= 4000 ? value : null;
  } catch {
    return null;
  }
}

function writeCardToken(token: unknown): void {
  if (typeof token !== "string" || !token) return;
  try {
    window.localStorage.setItem(CARD_KEY, token);
  } catch {
    /* storage blocked */
  }
}

interface StampApiResponse {
  ok?: boolean;
  reason?: string;
  state?: StampState;
  card?: string;
  user?: AuthUser | null;
  error?: string;
  loginUrl?: string;
  tokenPresent?: boolean;
  message?: string;
  server_time?: string;
}

export default function StampCard() {
  const [lang, setLang] = useState<Lang>("en");
  const langRef = useRef<Lang>("en");
  const [phase, setPhase] = useState<Phase>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [data, setData] = useState<StampState | null>(null);
  const [clientNow, setClientNow] = useState("");
  const [notice, setNotice] = useState<Notice>("none");
  const [celebrate, setCelebrate] = useState(false);
  const [newStampIndex, setNewStampIndex] = useState<number | null>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const [errorText, setErrorText] = useState("");
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [soundHint, setSoundHint] = useState(false);
  const [urlError, setUrlError] = useState<"setup" | "auth" | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [openUrl, setOpenUrl] = useState("");
  const [chromeHref, setChromeHref] = useState("");
  const [copied, setCopied] = useState(false);

  const startedRef = useRef(false);
  const tokenRef = useRef<string | null>(null);
  const urlErrorRef = useRef<"setup" | "auth" | null>(null);
  const scanningRef = useRef(false);
  const inAppRef = useRef(false);

  /** Show the "open in Chrome/Safari" screen with the scan link. */
  const showOpenBrowser = useCallback(() => {
    const token = tokenRef.current;
    const base = `${window.location.origin}/stamp`;
    const target = token ? `${base}?t=${encodeURIComponent(token)}` : base;
    setOpenUrl(target);
    setChromeHref(/Android/i.test(navigator.userAgent) ? chromeIntentUrl(target) : "");
    setCopied(false);
    setPhase("open_browser");
  }, []);

  const T = STRINGS[lang];

  const run = useCallback(
    async (token: string | null, options?: { keepView?: boolean }) => {
    const text = STRINGS[langRef.current];
    if (!options?.keepView) {
      setPhase("loading");
      setErrorText("");
    }

    if (urlErrorRef.current === "setup" && !token) {
      setErrorText(text.setupError);
      setPhase("config");
      return;
    }

    try {
      const savedCard = readCardToken();
      const res = await fetch("/api/stamp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(token ? { token } : {}),
          ...(savedCard ? { card: savedCard } : {}),
        }),
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as StampApiResponse | null;
      if (!json) {
        setErrorText(text.networkError);
        setPhase("error");
        return;
      }
      writeCardToken(json.card);
      if (typeof json.server_time === "string") setClientNow(json.server_time);

      if (res.status === 401) {
        const loginUrl = typeof json.loginUrl === "string" ? json.loginUrl : "/auth/login";
        const cameFromScan = Boolean(tokenRef.current) || json.tokenPresent === true;
        // Google blocks sign-in inside WhatsApp and other app browsers.
        // Ask the customer to open the same scan link in Chrome or Safari.
        if (cameFromScan && inAppRef.current) {
          showOpenBrowser();
          return;
        }
        // Came from a QR scan: go straight to Google sign-in, keeping the scan.
        if (tokenRef.current) {
          window.location.replace(`/auth/login?token=${encodeURIComponent(tokenRef.current)}`);
          return;
        }
        if (json.tokenPresent || loginUrl.includes("token=")) {
          window.location.replace(loginUrl);
          return;
        }
        setUser(null);
        setData(null);
        setNotice("none");
        setPhase("signed_out");
        return;
      }

      if (res.status === 503 && json.error === "not_configured") {
        setErrorText(json.message ?? "");
        setPhase("config");
        return;
      }

      if (!json.state) {
        setErrorText(text.networkError);
        setPhase("error");
        return;
      }

      const state = json.state;
      setUser(json.user ?? null);
      setData(state);
      setPhase("ready");
      const reason = json.reason;

      if (json.ok) {
        tokenRef.current = null;
        const index = state.card.stamps - 1;
        setNewStampIndex(index >= 0 ? index : null);
        setPulseKey((key) => key + 1);
        setNotice("none");
        setRedeemError(null);
        const completed = reason === "completed";
        setNotice(completed ? "none" : "added");
        setCelebrate(completed);
        playStampSound(completed);
        setSoundHint(hasPendingSound());
        return;
      }

      setNewStampIndex(null);

      if (reason === "already_stamped") {
        setNotice("already");
        setCelebrate(false);
      } else if (reason === "qr_expired") {
        setNotice("expired");
        setCelebrate(false);
      } else if (reason === "pending_redemption") {
        setNotice("none");
        setCelebrate(true);
      } else if (reason === "no_scan") {
        setNotice("none");
        setCelebrate(false);
      } else {
        // closed
        setNotice("closed");
        setCelebrate(false);
      }
    } catch {
      setErrorText(STRINGS[langRef.current].networkError);
      setPhase("error");
    }
    },
    [showOpenBrowser],
  );

  // First load: read language, take the QR token from the URL, then call the server.
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    try {
      const saved = window.localStorage.getItem("vr_lang");
      if (saved === "kn" || saved === "en") {
        setLang(saved);
        langRef.current = saved;
        document.documentElement.lang = saved;
      }
    } catch {
      /* storage blocked */
    }

    setClientNow(new Date().toISOString());
    inAppRef.current = isInAppBrowser(navigator.userAgent);

    const params = new URLSearchParams(window.location.search);
    const rawError = params.get("error");
    const errorKind = rawError === "setup" ? "setup" : rawError ? "auth" : null;
    if (errorKind) {
      urlErrorRef.current = errorKind;
      setUrlError(errorKind);
    }
    const rawToken = params.get("t");
    const token = rawToken && rawToken.trim() ? rawToken.trim() : null;
    if (rawToken !== null || rawError !== null) {
      params.delete("t");
      params.delete("error");
      const qs = params.toString();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`,
      );
    }

    tokenRef.current = token;
    void run(token);
  }, [run]);

  // Browsers block sound until the first tap. Play the waiting sound on that tap.
  useEffect(() => {
    const onDown = () => {
      unlockAudio();
      setSoundHint(false);
    };
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => window.removeEventListener("pointerdown", onDown);
  }, []);

  // Keep the greeting fresh while the page stays open.
  useEffect(() => {
    if (data) return;
    const id = window.setInterval(() => setClientNow(new Date().toISOString()), 30000);
    return () => window.clearInterval(id);
  }, [data]);

  const card = data?.card;
  const showOverlay = Boolean(
    phase === "ready" &&
      user &&
      card &&
      card.status === "complete" &&
      card.redeem_code &&
      celebrate,
  );

  useEffect(() => {
    if (!showOverlay) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [showOverlay]);

  const toggleLang = () => {
    const next: Lang = lang === "en" ? "kn" : "en";
    setLang(next);
    langRef.current = next;
    try {
      window.localStorage.setItem("vr_lang", next);
    } catch {
      /* storage blocked */
    }
    document.documentElement.lang = next;
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(openUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  /** A QR from the in-page scanner: a good counter QR adds the stamp at once. */
  const handleScanned = useCallback(
    (text: string): boolean => {
      const token = tokenFromQr(text);
      if (!token) return false;
      if (scanningRef.current) return true;
      scanningRef.current = true;
      setScanOpen(false);
      setScanning(true);
      setNotice("none");
      setRedeemError(null);
      unlockAudio();
      tokenRef.current = token;
      void run(token, { keepView: true }).finally(() => {
        scanningRef.current = false;
        setScanning(false);
      });
      return true;
    },
    [run],
  );

  const handleRedeem = async () => {
    if (!card?.redeem_code || redeeming) return;
    const text = STRINGS[langRef.current];
    setRedeeming(true);
    setRedeemError(null);
    try {
      const res = await fetch("/api/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: card.redeem_code, card: readCardToken() }),
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        reason?: string;
        state?: StampState;
        card?: string;
      } | null;
      if (!json) {
        setRedeemError(text.networkError);
        return;
      }
      if (res.status === 401) {
        window.location.reload();
        return;
      }
      writeCardToken(json.card);
      if (json.state) setData(json.state);

      if (json.ok || json.reason === "already_redeemed") {
        setCelebrate(false);
        setNewStampIndex(null);
        setNotice("redeemed");
      } else if (json.reason === "invalid_code") {
        setRedeemError(text.invalidCode);
      } else {
        setRedeemError(text.networkError);
      }
    } catch {
      setRedeemError(text.networkError);
    } finally {
      setRedeeming(false);
    }
  };

  const nowIso = data?.server_time ?? clientNow;
  const parts = nowIso ? istParts(new Date(nowIso)) : null;
  const firstName = user?.name?.trim() ? user.name.trim().split(/\s+/)[0] : "";
  const greetingText = parts
    ? `${T.greeting[greetingKey(parts.hour)]}${firstName ? `, ${firstName}` : ""}!`
    : "";
  const meal = parts ? mealKey(parts.hour, parts.minute) : "none";
  const business = data?.business ?? null;
  const isClosedNow = Boolean(data && business && !business.is_open);
  const size = data?.card_size ?? 9;
  const stamps = card?.stamps ?? 0;
  const nextOpenText =
    business?.next_open_at && nowIso ? formatNextOpen(business.next_open_at, nowIso, lang) : "";
  const completedAt = card?.completed_at ?? data?.server_time ?? nowIso;
  const showClosedBanner =
    notice !== "already" && notice !== "expired" && notice !== "redeemed" && isClosedNow;

  return (
    <div className="vr-app">
      <div className="vr-shell" lang={lang}>
        <header className="vr-top">
          <div className="vr-brand">
            <span className="vr-mark" aria-hidden="true">
              VR
            </span>
            <div>
              <p className="vr-brand-name">{T.brandShort}</p>
              <p className="vr-brand-sub">{T.brandSub}</p>
            </div>
          </div>
          <button
            type="button"
            className="vr-lang"
            onClick={toggleLang}
            aria-label={T.switchLangAria}
            lang={lang === "en" ? "kn" : "en"}
          >
            {T.switchLang}
          </button>
        </header>

        {parts && (
          <section className="vr-greet" aria-label={T.brand}>
            <h1 className="vr-greet-title">{greetingText}</h1>
            <p className="vr-greet-date">{formatIstWeekday(nowIso, lang)}</p>
            <div className="vr-pills">
              <span className="vr-pill">{T.meals[meal]}</span>
              {business &&
                (business.is_open ? (
                  <span className="vr-pill vr-pill--status">
                    <i aria-hidden="true" />
                    {T.openNow}
                    {business.close_at
                      ? ` ${T.openUntil} ${formatCloseTime(business.close_at, lang)}`
                      : ""}
                  </span>
                ) : (
                  <span className="vr-pill vr-pill--closed">
                    <i aria-hidden="true" />
                    {T.closedNow}
                  </span>
                ))}
            </div>
          </section>
        )}

        {phase === "ready" && data && (
          <>
            {notice === "added" && (
              <div className="vr-banner vr-banner--ok" role="status">
                <span className="vr-banner-icon" aria-hidden="true">
                  ✓
                </span>
                <div>
                  <p className="vr-banner-title">{T.stampAdded}</p>
                  <p className="vr-banner-sub">
                    {T.stampAddedSub
                      .replace("{count}", String(card?.stamps ?? 0))
                      .replace("{size}", String(size))}
                  </p>
                </div>
              </div>
            )}

            {notice === "already" && (
              <div className="vr-banner vr-banner--warn" role="status">
                <span className="vr-banner-icon" aria-hidden="true">
                  ⏳
                </span>
                <div>
                  <p className="vr-banner-title">{T.alreadyStamped}</p>
                  {card?.status === "complete" && card.redeem_code && (
                    <button
                      type="button"
                      className="vr-banner-btn"
                      onClick={() => setCelebrate(true)}
                    >
                      {T.rewardWaiting}
                    </button>
                  )}
                </div>
              </div>
            )}

            {notice === "expired" && (
              <div className="vr-banner vr-banner--error" role="alert">
                <span className="vr-banner-icon" aria-hidden="true">
                  ⌛
                </span>
                <p className="vr-banner-title">{T.qrExpired}</p>
              </div>
            )}

            {notice === "redeemed" && (
              <div className="vr-banner vr-banner--ok" role="status">
                <span className="vr-banner-icon" aria-hidden="true">
                  ✓
                </span>
                <p className="vr-banner-title">{T.redeemedToast}</p>
              </div>
            )}

            {showClosedBanner && (
              <div className="vr-banner vr-banner--closed" role="status">
                <span className="vr-banner-icon" aria-hidden="true">
                  🌙
                </span>
                <div>
                  <p className="vr-banner-title">{T.closedTitle}</p>
                  {nextOpenText && <p className="vr-banner-sub">{nextOpenText}</p>}
                  {business?.today_label && (
                    <p className="vr-banner-sub">{business.today_label}</p>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {phase === "loading" && (
          <section className="vr-card vr-center">
            <p className="vr-loading" role="status">
              {T.loading}
            </p>
          </section>
        )}

        {phase === "signed_out" && (
          <>
            <section className="vr-card">
              <p className="vr-scan-title">{T.scanPrompt}</p>
              <p className="vr-scan-sub">{T.scanPromptSub}</p>
              {urlError === "auth" && (
                <p className="vr-error-text" role="alert">
                  {T.authError}
                </p>
              )}
              <a
                className="vr-btn vr-btn--primary vr-google"
                href="/auth/login"
                onClick={(event) => {
                  if (inAppRef.current) {
                    event.preventDefault();
                    showOpenBrowser();
                  }
                }}
              >
                <span className="vr-google-mark" aria-hidden="true">
                  G
                </span>
                {T.signIn}
              </a>
              <p className="vr-signin-hint">{T.signInHint}</p>
            </section>
            <ul className="vr-rules">
              <li>{T.ruleOne}</li>
              <li>{T.ruleTwo}</li>
              <li>{T.ruleThree}</li>
            </ul>
          </>
        )}

        {phase === "open_browser" && (
          <section className="vr-card">
            <p className="vr-scan-title">{T.openBrowserTitle}</p>
            <p className="vr-scan-sub">{T.openBrowserBody}</p>
            {chromeHref && (
              <a className="vr-btn vr-btn--primary" href={chromeHref}>
                {T.openInChrome}
              </a>
            )}
            <button type="button" className="vr-btn vr-btn--small" onClick={() => void handleCopyLink()}>
              {copied ? T.copied : T.copyLink}
            </button>
            <p className="vr-signin-hint">{T.openBrowserTip}</p>
            <p className="vr-signin-hint" style={{ wordBreak: "break-all" }}>
              {openUrl}
            </p>
          </section>
        )}

        {phase === "error" && (
          <section className="vr-card vr-center">
            <h2 className="vr-scan-title">{T.errorTitle}</h2>
            <p className="vr-error-text" role="alert">
              {errorText || T.networkError}
            </p>
            <button
              type="button"
              className="vr-btn vr-btn--primary"
              onClick={() => void run(tokenRef.current)}
            >
              {T.retry}
            </button>
          </section>
        )}

        {phase === "config" && (
          <section className="vr-panel vr-center">
            <h1>{T.notConfiguredTitle}</h1>
            <p className="vr-error-text">{errorText}</p>
            <div className="vr-inline-actions">
              <a className="vr-btn vr-btn--small vr-btn--ghost-dark" href="/">
                {T.backToSite}
              </a>
            </div>
          </section>
        )}

        {phase === "ready" && data && user && (
          <section className="vr-card" aria-labelledby="card-title">
            <div className="vr-card-head">
              <h2 id="card-title">{T.yourCard}</h2>
              <span className="vr-card-name">{user.name}</span>
            </div>

            <p className="vr-count" aria-live="polite">
              {countLabel(stamps, size, lang)}
            </p>

            <div
              className="vr-progress"
              role="progressbar"
              aria-label={T.progressLabel}
              aria-valuemin={0}
              aria-valuemax={size}
              aria-valuenow={stamps}
            >
              <span
                className="vr-progress-fill"
                style={{ width: `${Math.min(100, (stamps / size) * 100)}%` }}
              />
            </div>

            <p className="vr-goal">
              <span className="vr-goal-icon" aria-hidden="true">
                ★
              </span>
              <span>{T.ruleThree}</span>
            </p>

            <div className="vr-scan-row">
              <ScanQrButton
                label={scanning ? T.pressingHint : T.scanQr}
                onScan={() => setScanOpen(true)}
                disabled={scanning}
              />
            </div>

            <div className="vr-press">
              <StampingPress
                stamps={stamps}
                size={size}
                hint={scanning ? T.pressingHint : T.pressHint}
              />
            </div>

            <ol className="vr-grid" aria-label={countLabel(stamps, size, lang)}>
              {Array.from({ length: size }, (_, i) => {
                const on = i < stamps;
                const pop = on && i === newStampIndex;
                return (
                  <li
                    key={pop ? `${pulseKey}-${i}` : i}
                    aria-hidden="true"
                    className={`vr-dot${on ? " vr-dot--on" : ""}${pop ? " vr-dot--pop" : ""}`}
                  >
                    {on ? (
                      <svg className="vr-seal" viewBox="0 0 48 48">
                        <path
                          d="M12 25l8 8 16-18"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <span>{i + 1}</span>
                    )}
                  </li>
                );
              })}
            </ol>

            <p className="vr-card-hint">
              {T.cardHint} {T.cardHint2}
            </p>
            <p className="vr-card-hint">{T.cardSavedHint}</p>

            {card?.status === "complete" && card.redeem_code && (
              <div style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="vr-btn vr-btn--small"
                  onClick={() => setCelebrate(true)}
                >
                  {T.rewardWaiting}
                </button>
              </div>
            )}

            <form method="post" action="/auth/logout" className="vr-card-foot">
              <span className="vr-user">{user.email}</span>
              <button type="submit" className="vr-linkbtn">
                {T.signOut}
              </button>
            </form>
          </section>
        )}

        {soundHint && (
          <p className="vr-sound-hint" role="status">
            {T.soundTap}
          </p>
        )}

        <footer className="vr-foot">
          <a href="/">{T.backToSite}</a>
        </footer>
      </div>

      {scanOpen && (
        <QrScanner
          labels={{
            scanTitle: T.scanTitle,
            scanSub: T.scanSub,
            scanCancel: T.scanCancel,
            scanInvalid: T.scanInvalid,
            scanCameraError: T.scanCameraError,
            scanSecure: T.scanSecure,
          }}
          onResult={handleScanned}
          onClose={() => setScanOpen(false)}
        />
      )}

      {showOverlay && card && user && (
        <div
          className="vr-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="complete-title"
          aria-describedby="complete-sub"
        >
          <div className="vr-ticket-wrap" lang={lang}>
            <div className="vr-ticket">
              <div className="vr-ticket-main">
                <p className="vr-ticket-presenter">{T.ticketPresenter}</p>
                <span className="vr-ticket-badge">{T.completeBadge}</span>
                <h2 id="complete-title" className="vr-ticket-title">
                  {T.completeTitle}
                </h2>
                <p id="complete-sub" className="vr-ticket-free">
                  {T.completeSub}
                </p>
                <span className="vr-ticket-watermark" aria-hidden="true">
                  9/9
                </span>

                <div className="vr-ticket-divider" aria-hidden="true" />

                <dl className="vr-ticket-rows">
                  <div>
                    <dt>{T.nameLabel}</dt>
                    <dd>{user.name}</dd>
                  </div>
                  <div>
                    <dt>{T.dateLabel}</dt>
                    <dd>{formatIstDate(completedAt, lang)}</dd>
                  </div>
                  <div>
                    <dt>{T.timeLabel}</dt>
                    <dd>{formatIstTime(completedAt, lang)}</dd>
                  </div>
                </dl>

                <p className="vr-code-label">{T.codeLabel}</p>
                <p className="vr-code">{card.redeem_code}</p>

                {redeemError && (
                  <p className="vr-redeem-error" role="alert">
                    {redeemError}
                  </p>
                )}

                <button
                  type="button"
                  className="vr-btn vr-btn--redeem"
                  onClick={() => void handleRedeem()}
                  disabled={redeeming}
                >
                  {redeeming ? T.redeeming : T.redeemButton}
                </button>
                <p className="vr-redeem-hint">{T.redeemHint}</p>
              </div>

              <div className="vr-ticket-stub" aria-hidden="true">
                <span className="vr-stub-code">VR</span>
                <span className="vr-stub-text">{T.ticketStub}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
