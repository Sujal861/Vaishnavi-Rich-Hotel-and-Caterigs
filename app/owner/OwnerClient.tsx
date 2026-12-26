"use client";

import { useCallback, useEffect, useState } from "react";
import type { OwnerHoursRow, OwnerHolidayRow, OwnerSettings } from "@/lib/types";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
// Monday first for the owner, like most Indian shop timings.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

type Phase = "loading" | "login" | "ready" | "error";

interface HourDraft {
  is_closed: boolean;
  open_time: string;
  close_time: string;
}

function toDraft(row: OwnerHoursRow): HourDraft {
  return { is_closed: row.is_closed, open_time: row.open_time, close_time: row.close_time };
}

function messageFor(reason: string | undefined): string {
  switch (reason) {
    case "close_before_open":
      return "Closing time must be after opening time.";
    case "invalid_hours":
      return "Enter both times as HH:MM.";
    case "invalid_date":
      return "Pick a valid date.";
    case "invalid_day":
      return "Pick a valid day.";
    default:
      return "Could not save. Try again.";
  }
}

export default function OwnerClient() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState("");
  const [passcode, setPasscode] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [settings, setSettings] = useState<OwnerSettings | null>(null);
  const [drafts, setDrafts] = useState<Record<number, HourDraft>>({});
  const [rowStatus, setRowStatus] = useState<Record<number, { kind: "ok" | "error"; text: string }>>({});
  const [savingDay, setSavingDay] = useState<number | null>(null);

  const [holidayDate, setHolidayDate] = useState("");
  const [holidayLabel, setHolidayLabel] = useState("");
  const [holidayClosed, setHolidayClosed] = useState(true);
  const [holidayOpen, setHolidayOpen] = useState("08:00");
  const [holidayClose, setHolidayClose] = useState("13:00");
  const [holidayError, setHolidayError] = useState("");
  const [holidaySaving, setHolidaySaving] = useState(false);

  const applySettings = useCallback((next: OwnerSettings) => {
    setSettings(next);
    const nextDrafts: Record<number, HourDraft> = {};
    for (const row of next.hours) nextDrafts[row.day_of_week] = toDraft(row);
    setDrafts(nextDrafts);
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/owner/settings", { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        settings?: OwnerSettings;
        error?: string;
        message?: string;
      } | null;

      if (res.status === 401) {
        setPhase("login");
        return;
      }
      if (!res.ok || !json?.ok || !json.settings) {
        setError(json?.message || "Could not load the settings.");
        setPhase("error");
        return;
      }
      applySettings(json.settings);
      setPhase("ready");
    } catch {
      setError("Could not reach the server. Check the internet and try again.");
      setPhase("error");
    }
  }, [applySettings]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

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
        message?: string;
      } | null;
      if (res.ok && json?.ok) {
        setPasscode("");
        setPhase("loading");
        await loadSettings();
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

  const updateDraft = (day: number, patch: Partial<HourDraft>) => {
    setDrafts((prev) => ({ ...prev, [day]: { ...prev[day], ...patch } }));
    setRowStatus((prev) => {
      if (!prev[day]) return prev;
      const next = { ...prev };
      delete next[day];
      return next;
    });
  };

  const saveDay = async (day: number) => {
    const draft = drafts[day];
    if (!draft || savingDay !== null) return;
    setSavingDay(day);
    setRowStatus((prev) => {
      const next = { ...prev };
      delete next[day];
      return next;
    });
    try {
      const res = await fetch("/api/owner/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_hours",
          day_of_week: day,
          is_closed: draft.is_closed,
          open_time: draft.open_time,
          close_time: draft.close_time,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        reason?: string;
        settings?: OwnerSettings;
      } | null;
      if (res.ok && json?.ok && json.settings) {
        setSettings(json.settings);
        const row = json.settings.hours.find((h) => h.day_of_week === day);
        if (row) setDrafts((prev) => ({ ...prev, [day]: toDraft(row) }));
        setRowStatus((prev) => ({ ...prev, [day]: { kind: "ok", text: "Saved" } }));
      } else if (res.status === 401) {
        setPhase("login");
      } else {
        setRowStatus((prev) => ({
          ...prev,
          [day]: { kind: "error", text: messageFor(json?.reason) },
        }));
      }
    } catch {
      setRowStatus((prev) => ({
        ...prev,
        [day]: { kind: "error", text: "Could not reach the server." },
      }));
    } finally {
      setSavingDay(null);
    }
  };

  const addHoliday = async (event: React.FormEvent) => {
    event.preventDefault();
    if (holidaySaving) return;
    setHolidayError("");
    if (!holidayDate) {
      setHolidayError("Pick a date.");
      return;
    }
    setHolidaySaving(true);
    try {
      const res = await fetch("/api/owner/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_holiday",
          date: holidayDate,
          label: holidayLabel,
          is_closed: holidayClosed,
          open_time: holidayClosed ? null : holidayOpen,
          close_time: holidayClosed ? null : holidayClose,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        reason?: string;
        settings?: OwnerSettings;
      } | null;
      if (res.ok && json?.ok && json.settings) {
        setSettings(json.settings);
        setHolidayDate("");
        setHolidayLabel("");
        setHolidayClosed(true);
      } else if (res.status === 401) {
        setPhase("login");
      } else {
        setHolidayError(messageFor(json?.reason));
      }
    } catch {
      setHolidayError("Could not reach the server.");
    } finally {
      setHolidaySaving(false);
    }
  };

  const removeHoliday = async (date: string) => {
    setHolidayError("");
    try {
      const res = await fetch("/api/owner/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_holiday", date }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        settings?: OwnerSettings;
      } | null;
      if (res.ok && json?.ok && json.settings) {
        setSettings(json.settings);
      } else if (res.status === 401) {
        setPhase("login");
      } else {
        setHolidayError("Could not remove. Try again.");
      }
    } catch {
      setHolidayError("Could not reach the server.");
    }
  };

  const formatHoliday = (h: OwnerHolidayRow) => {
    if (h.is_closed) return "Closed all day";
    return `Open ${h.open_time ?? ""} to ${h.close_time ?? ""}`;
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
              <p className="vr-brand-sub">Owner settings</p>
            </div>
          </div>
          <div className="vr-top-links">
            <a className="vr-lang" href="/counter">
              Counter QR
            </a>
            <a className="vr-lang" href="/neon">
              Data
            </a>
          </div>
        </header>

        {phase === "loading" && (
          <section className="vr-panel vr-center">
            <p className="vr-loading" role="status">
              Loading…
            </p>
          </section>
        )}

        {phase === "login" && (
          <section className="vr-panel">
            <h1>Owner sign in</h1>
            <p className="vr-panel-sub">
              Enter the owner passcode to change opening hours and holidays.
            </p>
            <form className="vr-form" onSubmit={handleLogin}>
              <div className="vr-field">
                <label htmlFor="owner-passcode">Owner passcode</label>
                <input
                  id="owner-passcode"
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
                {loggingIn ? "Checking…" : "Sign in"}
              </button>
            </form>
          </section>
        )}

        {phase === "error" && (
          <section className="vr-panel vr-center">
            <h1>Settings are not ready</h1>
            <p className="vr-error-text" role="alert">
              {error}
            </p>
            <div className="vr-inline-actions">
              <button
                type="button"
                className="vr-btn vr-btn--small"
                onClick={() => {
                  setPhase("loading");
                  void loadSettings();
                }}
              >
                Try again
              </button>
            </div>
          </section>
        )}

        {phase === "ready" && settings && (
          <>
            <section className="vr-panel">
              <h1>Opening hours</h1>
              <p className="vr-panel-sub">
                All times are India time (Asia/Kolkata). Stamps work only inside these hours.
              </p>

              {DAY_ORDER.map((day) => {
                const draft = drafts[day];
                if (!draft) return null;
                const status = rowStatus[day];
                return (
                  <div className="vr-hour-row" key={day}>
                    <div className="vr-hour-row-head">
                      <span className="vr-hour-day">{DAY_NAMES[day]}</span>
                      <label className="vr-check">
                        <input
                          type="checkbox"
                          checked={draft.is_closed}
                          onChange={(e) => updateDraft(day, { is_closed: e.target.checked })}
                        />
                        Closed
                      </label>
                    </div>
                    <div className="vr-hour-times">
                      <div className="vr-field">
                        <label htmlFor={`open-${day}`}>Opens</label>
                        <input
                          id={`open-${day}`}
                          className="vr-input"
                          type="time"
                          value={draft.open_time}
                          disabled={draft.is_closed}
                          onChange={(e) => updateDraft(day, { open_time: e.target.value })}
                        />
                      </div>
                      <div className="vr-field">
                        <label htmlFor={`close-${day}`}>Closes</label>
                        <input
                          id={`close-${day}`}
                          className="vr-input"
                          type="time"
                          value={draft.close_time}
                          disabled={draft.is_closed}
                          onChange={(e) => updateDraft(day, { close_time: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="vr-hour-row-foot">
                      <div>
                        {status && (
                          <span
                            className={status.kind === "ok" ? "vr-saved" : "vr-error"}
                            role={status.kind === "error" ? "alert" : "status"}
                          >
                            {status.text}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="vr-btn vr-btn--small"
                        onClick={() => void saveDay(day)}
                        disabled={savingDay !== null}
                      >
                        {savingDay === day ? "Saving…" : "Save"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>

            <section className="vr-panel">
              <h2>Holidays and special hours</h2>
              <p className="vr-panel-sub">
                A holiday overrides the weekly hours for that one date. Use special hours for a
                short festival day.
              </p>

              <form className="vr-form" onSubmit={addHoliday}>
                <div className="vr-hour-times">
                  <div className="vr-field">
                    <label htmlFor="holiday-date">Date</label>
                    <input
                      id="holiday-date"
                      className="vr-input"
                      type="date"
                      value={holidayDate}
                      onChange={(e) => setHolidayDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="vr-field">
                    <label htmlFor="holiday-label">Name (optional)</label>
                    <input
                      id="holiday-label"
                      className="vr-input"
                      type="text"
                      maxLength={80}
                      placeholder="Festival or function"
                      value={holidayLabel}
                      onChange={(e) => setHolidayLabel(e.target.value)}
                    />
                  </div>
                </div>

                <label className="vr-check">
                  <input
                    type="checkbox"
                    checked={holidayClosed}
                    onChange={(e) => setHolidayClosed(e.target.checked)}
                  />
                  Closed all day
                </label>

                {!holidayClosed && (
                  <div className="vr-hour-times">
                    <div className="vr-field">
                      <label htmlFor="holiday-open">Opens</label>
                      <input
                        id="holiday-open"
                        className="vr-input"
                        type="time"
                        value={holidayOpen}
                        onChange={(e) => setHolidayOpen(e.target.value)}
                      />
                    </div>
                    <div className="vr-field">
                      <label htmlFor="holiday-close">Closes</label>
                      <input
                        id="holiday-close"
                        className="vr-input"
                        type="time"
                        value={holidayClose}
                        onChange={(e) => setHolidayClose(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {holidayError && (
                  <p className="vr-error" role="alert">
                    {holidayError}
                  </p>
                )}

                <button type="submit" className="vr-btn vr-btn--primary" disabled={holidaySaving}>
                  {holidaySaving ? "Saving…" : "Add day"}
                </button>
              </form>

              {settings.holidays.length === 0 ? (
                <p className="vr-note">No holidays or special hours yet.</p>
              ) : (
                settings.holidays.map((holiday) => (
                  <div className="vr-holiday-row" key={holiday.holiday_date}>
                    <div>
                      <strong>
                        {holiday.holiday_date} · {holiday.label}
                      </strong>
                      <span>{formatHoliday(holiday)}</span>
                    </div>
                    <button
                      type="button"
                      className="vr-btn vr-btn--small vr-btn--danger"
                      onClick={() => void removeHoliday(holiday.holiday_date)}
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </section>

            <section className="vr-panel">
              <h2>Shop links</h2>
              <div className="vr-inline-actions">
                <a className="vr-btn vr-btn--small vr-btn--ghost-dark" href="/counter">
                  Counter QR
                </a>
                <a
                  className="vr-btn vr-btn--small vr-btn--ghost-dark"
                  href="/stamp"
                  target="_blank"
                  rel="noopener"
                >
                  Open stamp page
                </a>
                <a className="vr-btn vr-btn--small vr-btn--ghost-dark" href="/">
                  Hotel website
                </a>
              </div>
            </section>
          </>
        )}

        <footer className="vr-foot">
          <a href="/">Back to hotel website</a>
        </footer>
      </div>
    </div>
  );
}
