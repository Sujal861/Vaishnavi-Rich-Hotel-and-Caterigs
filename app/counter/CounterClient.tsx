"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface QrData {
  ok: true;
  token: string;
  url: string;
  svg: string;
  expiresAt: string;
  windowSeconds: number;
  now: string;
}

type Phase = "loading" | "login" | "ready" | "error";

export default function CounterClient() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [qr, setQr] = useState<QrData | null>(null);
  const [error, setError] = useState("");
  const [passcode, setPasscode] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [remaining, setRemaining] = useState(60);
  const [progress, setProgress] = useState(1);

  const offsetRef = useRef(0); // server time minus phone time
  const refreshForRef = useRef<string | null>(null);

  const loadQr = useCallback(async () => {
    try {
      const res = await fetch("/api/counter/qr", { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as (QrData & { message?: string }) | null;

      if (res.status === 401) {
        setPhase("login");
        return;
      }
      if (!res.ok || !json?.ok) {
        setError(json?.message || "Could not load the QR code.");
        setPhase("error");
        return;
      }

      const serverNow = Date.parse(json.now);
      if (!Number.isNaN(serverNow)) offsetRef.current = serverNow - Date.now();
      setQr(json);
      setError("");
      setPhase("ready");
    } catch {
      setError("Could not reach the server. Check the internet and try again.");
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    void loadQr();
  }, [loadQr]);

  // Countdown bar. When the 60 seconds end, fetch the next QR.
  useEffect(() => {
    if (phase !== "ready" || !qr) return;
    const expiresMs = Date.parse(qr.expiresAt);
    const windowMs = qr.windowSeconds * 1000;

    const update = () => {
      const serverNow = Date.now() + offsetRef.current;
      const left = expiresMs - serverNow;
      setRemaining(Math.max(0, Math.ceil(left / 1000)));
      setProgress(Math.max(0, Math.min(1, left / windowMs)));
      if (left <= 50 && refreshForRef.current !== qr.expiresAt) {
        refreshForRef.current = qr.expiresAt;
        void loadQr();
      }
    };

    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [phase, qr, loadQr]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loggingIn) return;
    setLoggingIn(true);
    setLoginError("");
    try {
      const res = await fetch("/api/owner/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        message?: string;
      } | null;
      if (res.ok && json?.ok) {
        setPasscode("");
        setQr(null);
        refreshForRef.current = null;
        await loadQr();
      } else if (res.status === 503) {
        setLoginError(json?.message || "OWNER_PASSCODE is not set on the server.");
      } else {
        setLoginError("Wrong passcode. Try again.");
      }
    } catch {
      setLoginError("Could not reach the server. Try again.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLock = async () => {
    try {
      await fetch("/api/owner/logout", { method: "POST" });
    } catch {
      /* lock locally anyway */
    }
    setQr(null);
    refreshForRef.current = null;
    setPhase("login");
  };

  return (
    <div className="vr-app">
      <div className="vr-shell vr-shell--wide">
        <header className="vr-top">
          <div className="vr-brand">
            <span className="vr-mark" aria-hidden="true">
              VR
            </span>
            <div>
              <p className="vr-brand-name">Vaishnavi Rich</p>
              <p className="vr-brand-sub">Counter QR</p>
            </div>
          </div>
          <a className="vr-lang" href="/owner" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>
            Hours
          </a>
        </header>

        {phase === "loading" && (
          <section className="vr-panel vr-center">
            <p className="vr-loading" role="status">
              Loading QR…
            </p>
          </section>
        )}

        {phase === "login" && (
          <section className="vr-panel">
            <h1>Open the counter screen</h1>
            <p className="vr-panel-sub">
              Enter the owner passcode. This keeps the counter QR on the shop phone or tablet only.
            </p>
            <form className="vr-form" onSubmit={handleLogin}>
              <div className="vr-field">
                <label htmlFor="counter-passcode">Owner passcode</label>
                <input
                  id="counter-passcode"
                  className="vr-input"
                  type="password"
                  autoComplete="current-password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  required
                />
              </div>
              {loginError && (
                <p className="vr-error" role="alert">
                  {loginError}
                </p>
              )}
              <button type="submit" className="vr-btn vr-btn--primary" disabled={loggingIn}>
                {loggingIn ? "Checking…" : "Open counter screen"}
              </button>
            </form>
          </section>
        )}

        {phase === "error" && (
          <section className="vr-panel vr-center">
            <h1>Counter QR is not ready</h1>
            <p className="vr-error-text" role="alert">
              {error}
            </p>
            <div className="vr-inline-actions">
              <button
                type="button"
                className="vr-btn vr-btn--small"
                onClick={() => {
                  setPhase("loading");
                  void loadQr();
                }}
              >
                Try again
              </button>
            </div>
          </section>
        )}

        {phase === "ready" && qr && (
          <section className="vr-panel" aria-labelledby="counter-title">
            <h1 id="counter-title">Scan to get a stamp</h1>
            <p className="vr-panel-sub">
              Vaishnavi Rich Hotel and Caterings · One stamp per customer per day
            </p>

            <div
              className="vr-qr-frame"
              key={qr.token}
              dangerouslySetInnerHTML={{ __html: qr.svg }}
              role="img"
              aria-label="QR code for the stamp card. It changes every 60 seconds."
            />

            <div className="vr-qr-meta" aria-live="polite">
              <span>New QR in {remaining}s</span>
              <span>Changes every {qr.windowSeconds}s</span>
            </div>
            <div className="vr-bar" aria-hidden="true">
              <div className="vr-bar-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>

            <p className="vr-note">
              Keep this screen open on the counter phone or tablet. The QR changes every{" "}
              {qr.windowSeconds} seconds, so an old photo stops working. Scanning is free; the
              customer needs someone at the counter only when they show the free meal code.
            </p>
            <p className="vr-note" style={{ wordBreak: "break-all" }}>
              Link: {qr.url}
            </p>

            <div className="vr-panel-actions">
              <a
                className="vr-btn vr-btn--small vr-btn--primary"
                href="/stamp"
                target="_blank"
                rel="noopener"
              >
                Open stamp page
              </a>
              <button
                type="button"
                className="vr-btn vr-btn--small vr-btn--ghost-dark"
                onClick={() => void handleLock()}
              >
                Lock screen
              </button>
            </div>
          </section>
        )}

        <footer className="vr-foot">
          <a href="/">Back to hotel website</a>
        </footer>
      </div>
    </div>
  );
}
