"use client";

import { useCallback, useEffect, useState } from "react";

interface QrData {
  ok: true;
  token: string;
  url: string;
  svg: string;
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
  const [liveOrigin, setLiveOrigin] = useState<string | null>(null);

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

      setQr(json);
      setError("");
      try {
        const canonical = new URL(json.url).origin;
        setLiveOrigin(canonical !== window.location.origin ? canonical : null);
      } catch {
        setLiveOrigin(null);
      }
      setPhase("ready");
    } catch {
      setError("Could not reach the server. Check the internet and try again.");
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    void loadQr();
  }, [loadQr]);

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
          <div className="vr-top-links">
            <a className="vr-lang" href="/owner">
              Hours
            </a>
            <a className="vr-lang" href="/neon">
              Data
            </a>
          </div>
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
            {liveOrigin && (
              <div className="vr-banner vr-banner--warn" role="alert">
                <span className="vr-banner-icon" aria-hidden="true">
                  !
                </span>
                <div>
                  <p className="vr-banner-title">This counter page is on an old link</p>
                  <p className="vr-banner-sub">
                    Google sign-in shows &quot;Setup is not finished&quot; from this link. Open the live
                    counter page instead and scan the QR on it.
                  </p>
                  <a
                    className="vr-btn vr-btn--small vr-btn--primary"
                    href={`${liveOrigin}/counter`}
                  >
                    Open live counter page
                  </a>
                </div>
              </div>
            )}
            <h1 id="counter-title">Scan to get a stamp</h1>
            <p className="vr-panel-sub">
              Vaishnavi Rich Hotel and Caterings · One stamp per customer per day
            </p>

            <div
              className="vr-qr-frame"
              dangerouslySetInnerHTML={{ __html: qr.svg }}
              role="img"
              aria-label="QR code for the stamp card. This QR stays the same."
            />

            <div className="vr-qr-meta">
              <span>One QR for every scan</span>
            </div>

            <p className="vr-note">
              This QR stays the same. When a customer scans it, the server checks the current
              time: open hours and one stamp per customer per day. The customer sees their new
              stamp on their phone. Someone at the counter is needed only when the customer shows
              the free meal code.
            </p>
            <p className="vr-note" style={{ wordBreak: "break-all" }}>
              Link: {qr.url}
            </p>

            <div className="vr-panel-actions">
              <a
                className="vr-btn vr-btn--small vr-btn--primary"
                href={qr.url}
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
