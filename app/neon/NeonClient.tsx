"use client";

import { useCallback, useEffect, useState } from "react";

interface DataUser {
  id: string;
  name: string;
  email: string;
  created_at: string | null;
  last_sign_in: string | null;
  sessions: number;
  user_key: string;
  last_stamp_date: string | null;
}

interface DataStampDay {
  user_key: string;
  last_stamp_date: string;
  name: string | null;
  email: string | null;
}

interface DataRedeemed {
  code_hash: string;
  redeemed_at: string | null;
}

interface DataHour {
  day_of_week: number;
  is_closed: boolean;
  open_time: string;
  close_time: string;
}

interface DataHoliday {
  holiday_date: string;
  label: string;
  is_closed: boolean;
  open_time: string | null;
  close_time: string | null;
}

interface NeonData {
  ok: true;
  generated_at: string;
  summary: {
    customers: number;
    stamped_customers: number;
    stamped_today: number;
    redemptions: number;
    holidays: number;
  };
  settings: { card_size: number; qr_secret_set: boolean; updated_at: string | null };
  users: DataUser[];
  stamp_days: DataStampDay[];
  redeemed_codes: DataRedeemed[];
  business_hours: DataHour[];
  holidays: DataHoliday[];
}

type Phase = "loading" | "login" | "ready" | "error";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function formatIst(value: string | null, withTime: boolean): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: true } : {}),
  }).format(date);
}

function shortKey(key: string): string {
  if (key.length <= 12) return key;
  return `${key.slice(0, 6)}…${key.slice(-4)}`;
}

export default function NeonClient() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [data, setData] = useState<NeonData | null>(null);
  const [error, setError] = useState("");
  const [passcode, setPasscode] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/neon/data", { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as
        | NeonData
        | { ok?: false; error?: string; message?: string }
        | null;

      if (res.status === 401) {
        setPhase("login");
        return;
      }
      if (!res.ok || !json || json.ok !== true) {
        const message =
          json && "message" in json && json.message ? json.message : "Could not load the data from Neon.";
        setError(message);
        setPhase("error");
        return;
      }
      setData(json);
      setError("");
      setPhase("ready");
    } catch {
      setError("Could not reach the server. Check the internet and try again.");
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
      const json = (await res.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      if (res.ok && json?.ok) {
        setPasscode("");
        setPhase("loading");
        await loadData();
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

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleLock = async () => {
    try {
      await fetch("/api/owner/logout", { method: "POST" });
    } catch {
      /* lock locally anyway */
    }
    setData(null);
    setPhase("login");
  };

  const hours = data
    ? [...data.business_hours].sort((a, b) => DAY_ORDER.indexOf(a.day_of_week) - DAY_ORDER.indexOf(b.day_of_week))
    : [];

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
              <p className="vr-brand-sub">Neon data</p>
            </div>
          </div>
          <div className="vr-top-links">
            <a className="vr-lang" href="/owner">
              Hours
            </a>
            <a className="vr-lang" href="/counter">
              Counter QR
            </a>
          </div>
        </header>

        {phase === "loading" && (
          <section className="vr-panel vr-center">
            <p className="vr-loading" role="status">
              Loading data from Neon…
            </p>
          </section>
        )}

        {phase === "login" && (
          <section className="vr-panel">
            <h1>Owner sign in</h1>
            <p className="vr-panel-sub">
              Enter the owner passcode to see all customers, stamps and redeemed codes kept in Neon.
            </p>
            <form className="vr-form" onSubmit={handleLogin}>
              <div className="vr-field">
                <label htmlFor="neon-passcode">Owner passcode</label>
                <input
                  id="neon-passcode"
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
                {loggingIn ? "Checking…" : "Open Neon data"}
              </button>
            </form>
          </section>
        )}

        {phase === "error" && (
          <section className="vr-panel vr-center">
            <h1>Neon data is not ready</h1>
            <p className="vr-error-text" role="alert">
              {error}
            </p>
            <div className="vr-inline-actions">
              <button
                type="button"
                className="vr-btn vr-btn--small"
                onClick={() => {
                  setPhase("loading");
                  void loadData();
                }}
              >
                Try again
              </button>
            </div>
          </section>
        )}

        {phase === "ready" && data && (
          <>
            <section className="vr-panel" aria-labelledby="neon-title">
              <h1 id="neon-title">Everything in Neon</h1>
              <p className="vr-panel-sub">
                Updated {formatIst(data.generated_at, true)} (India time). Only the owner can see this
                page.
              </p>

              <div className="vr-stats">
                <div className="vr-stat">
                  <span className="vr-stat-value">{data.summary.customers}</span>
                  <span className="vr-stat-label">Signed-in customers</span>
                </div>
                <div className="vr-stat">
                  <span className="vr-stat-value">{data.summary.stamped_customers}</span>
                  <span className="vr-stat-label">Customers with a stamp</span>
                </div>
                <div className="vr-stat">
                  <span className="vr-stat-value">{data.summary.stamped_today}</span>
                  <span className="vr-stat-label">Stamped today</span>
                </div>
                <div className="vr-stat">
                  <span className="vr-stat-value">{data.summary.redemptions}</span>
                  <span className="vr-stat-label">Rewards redeemed</span>
                </div>
                <div className="vr-stat">
                  <span className="vr-stat-value">{data.settings.card_size}</span>
                  <span className="vr-stat-label">Stamps per card</span>
                </div>
                <div className="vr-stat">
                  <span className="vr-stat-value">{data.summary.holidays}</span>
                  <span className="vr-stat-label">Holidays set</span>
                </div>
              </div>

              <div className="vr-panel-actions">
                <button
                  type="button"
                  className="vr-btn vr-btn--small vr-btn--primary"
                  onClick={() => void handleRefresh()}
                  disabled={refreshing}
                >
                  {refreshing ? "Refreshing…" : "Refresh"}
                </button>
                <button
                  type="button"
                  className="vr-btn vr-btn--small vr-btn--ghost-dark"
                  onClick={() => void handleLock()}
                >
                  Lock screen
                </button>
              </div>
            </section>

            <section className="vr-panel" aria-labelledby="neon-users-title">
              <h2 id="neon-users-title" className="vr-data-title">
                Signed-in customers{" "}
                <span className="vr-data-count">{data.users.length}</span>
              </h2>
              <p className="vr-data-note">
                From Neon Auth, the Google sign-in list. Name and email are kept here by Neon Auth, not
                in the stamp tables.
              </p>
              {data.users.length === 0 ? (
                <p className="vr-data-empty">No customer has signed in yet.</p>
              ) : (
                <div className="vr-table-wrap">
                  <table className="vr-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Joined</th>
                        <th>Last sign-in</th>
                        <th>Sign-ins</th>
                        <th>Last stamp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.users.map((user) => (
                        <tr key={user.id}>
                          <td>{user.name}</td>
                          <td>{user.email}</td>
                          <td>{formatIst(user.created_at, false)}</td>
                          <td>{formatIst(user.last_sign_in, true)}</td>
                          <td>{user.sessions}</td>
                          <td>{user.last_stamp_date ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="vr-panel" aria-labelledby="neon-stamps-title">
              <h2 id="neon-stamps-title" className="vr-data-title">
                Stamp records <span className="vr-data-count">{data.stamp_days.length}</span>
              </h2>
              <p className="vr-data-note">
                Each row is one customer&apos;s last stamp date. The key is scrambled, so the stamp table
                itself holds no name or email.
              </p>
              {data.stamp_days.length === 0 ? (
                <p className="vr-data-empty">No stamps yet. They appear here after the first press.</p>
              ) : (
                <div className="vr-table-wrap">
                  <table className="vr-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Email</th>
                        <th>Last stamp date</th>
                        <th>Key</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.stamp_days.map((row) => (
                        <tr key={row.user_key}>
                          <td>{row.name ?? "Signed-in customer"}</td>
                          <td>{row.email ?? "—"}</td>
                          <td>{row.last_stamp_date}</td>
                          <td className="vr-mono">{shortKey(row.user_key)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="vr-panel" aria-labelledby="neon-redeemed-title">
              <h2 id="neon-redeemed-title" className="vr-data-title">
                Redeemed reward codes <span className="vr-data-count">{data.redeemed_codes.length}</span>
              </h2>
              <p className="vr-data-note">Only a one-way hash of each code is kept, with the time it was used.</p>
              {data.redeemed_codes.length === 0 ? (
                <p className="vr-data-empty">No reward has been redeemed yet.</p>
              ) : (
                <div className="vr-table-wrap">
                  <table className="vr-table">
                    <thead>
                      <tr>
                        <th>Redeemed at</th>
                        <th>Code hash</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.redeemed_codes.map((row) => (
                        <tr key={row.code_hash}>
                          <td>{formatIst(row.redeemed_at, true)}</td>
                          <td className="vr-mono">{shortKey(row.code_hash)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="vr-panel" aria-labelledby="neon-hours-title">
              <h2 id="neon-hours-title" className="vr-data-title">
                Opening hours
              </h2>
              <ul className="vr-data-list">
                {hours.map((row) => (
                  <li key={row.day_of_week}>
                    <span>{DAY_NAMES[row.day_of_week] ?? `Day ${row.day_of_week}`}</span>
                    <span>
                      {row.is_closed ? "Closed" : `${row.open_time} – ${row.close_time}`}
                    </span>
                  </li>
                ))}
              </ul>
              <h3 className="vr-data-subtitle">Holidays and special hours</h3>
              {data.holidays.length === 0 ? (
                <p className="vr-data-empty">No holidays or special hours set.</p>
              ) : (
                <ul className="vr-data-list">
                  {data.holidays.map((row) => (
                    <li key={row.holiday_date}>
                      <span>
                        {row.holiday_date} · {row.label}
                      </span>
                      <span>
                        {row.is_closed
                          ? "Closed all day"
                          : `${row.open_time ?? ""} – ${row.close_time ?? ""}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        <footer className="vr-foot">
          <a href="/owner">Owner settings</a>
          {" · "}
          <a href="/counter">Counter QR</a>
        </footer>
      </div>
    </div>
  );
}
