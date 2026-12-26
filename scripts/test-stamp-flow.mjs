/**
 * End-to-end test for the stamp card.
 *
 * Runs the production build in test mode (STAMP_TEST_MODE=1) with the real
 * db/schema.sql rules executed in PGlite (Postgres in WebAssembly).
 * Tests the server through real HTTP calls: fixed QR, one stamp per day,
 * closed hours, holidays, 9th stamp, redemption once.
 *
 * Usage: npm run build && npm test
 */

import { spawn } from "node:child_process";
import process from "node:process";

const PORT = Number(process.env.TEST_PORT || 3199);
const BASE = `http://127.0.0.1:${PORT}`;
const OWNER_PASSCODE = "test-owner-passcode-123";

let passed = 0;
let failed = 0;

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function section(title) {
  console.log(`\n== ${title} ==`);
}

/** Compare two timestamps by instant (Postgres may print +00:00 instead of Z). */
function sameInstant(a, b) {
  return typeof a === "string" && typeof b === "string" && Date.parse(a) === Date.parse(b);
}

/** IST timestamp helper: ist("2026-12-25", "10:00") -> ISO UTC string. */
function ist(date, time) {
  const fullTime = time.length === 5 ? `${time}:00` : time;
  return new Date(`${date}T${fullTime}+05:30`).toISOString();
}

async function waitForServer(timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/stamp`);
      if (res.status < 500) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"],
  {
    env: {
      ...process.env,
      NODE_ENV: "production",
      STAMP_TEST_MODE: "1",
      OWNER_PASSCODE,
      DATABASE_URL: "",
      NEON_AUTH_BASE_URL: "",
      NEON_AUTH_COOKIE_SECRET: "",
      NEXT_PUBLIC_SITE_URL: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);

let serverLog = "";
server.stdout.on("data", (d) => {
  serverLog += d.toString();
});
server.stderr.on("data", (d) => {
  serverLog += d.toString();
});

function parseCookies(res) {
  const jar = {};
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const line of raw) {
    const [pair] = line.split(";");
    const idx = pair.indexOf("=");
    if (idx > 0) jar[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
  }
  return jar;
}

class Client {
  constructor() {
    this.cookies = {};
    // The signed stamp card, kept on the customer's phone (localStorage).
    this.card = null;
  }

  cookieHeader() {
    return Object.entries(this.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  storeCookies(res) {
    const fresh = parseCookies(res);
    for (const [name, value] of Object.entries(fresh)) {
      if (value === "") delete this.cookies[name];
      else this.cookies[name] = value;
    }
  }

  async request(path, { method = "GET", body, now } = {}) {
    const headers = {};
    if (this.cookieHeader()) headers.Cookie = this.cookieHeader();
    let payload = body;
    if (
      this.card &&
      payload &&
      typeof payload === "object" &&
      payload.card === undefined &&
      (path === "/api/stamp" || path === "/api/redeem")
    ) {
      payload = { ...payload, card: this.card };
    }
    if (payload !== undefined) headers["Content-Type"] = "application/json";
    if (now) headers["x-test-now"] = now;
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
      redirect: "manual",
    });
    this.storeCookies(res);
    return res;
  }

  async json(path, options) {
    const res = await this.request(path, options);
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    // Like the phone page: save the new signed card from the response.
    if (data && typeof data.card === "string") this.card = data.card;
    return { status: res.status, data, res };
  }
}

async function loginCustomer(email, name) {
  const c = new Client();
  const { status, data } = await c.json("/api/test/login", {
    method: "POST",
    body: { email, name },
  });
  if (status !== 200 || !data?.ok) throw new Error(`test login failed for ${email}`);
  return c;
}

async function main() {
  const up = await waitForServer();
  if (!up) {
    console.error("Server did not start.\n", serverLog.slice(-2000));
    process.exit(1);
  }

  // -------------------------------------------------------------------------
  section("Existing website and pages");
  {
    const home = await fetch(`${BASE}/`);
    const homeHtml = await home.text();
    check("GET / serves the existing hotel website", home.status === 200 && homeHtml.includes("Vaishnavi Rich Hotel and Caterings") && homeHtml.includes('href="/stamp"'));
    const css = await fetch(`${BASE}/assets/css/style.css`);
    check("Existing static assets still load", css.status === 200);
    const terms = await fetch(`${BASE}/terms.html`);
    check("Existing terms page still loads", terms.status === 200);
    const stampPage = await fetch(`${BASE}/stamp`);
    const stampHtml = await stampPage.text();
    check("GET /stamp returns the stamp card page", stampPage.status === 200 && stampHtml.includes("Stamp card"));
    const counterPage = await fetch(`${BASE}/counter`);
    check("GET /counter returns the counter page", counterPage.status === 200);
    const ownerPage = await fetch(`${BASE}/owner`);
    check("GET /owner returns the owner page", ownerPage.status === 200);
  }

  // -------------------------------------------------------------------------
  section("Owner login and fixed counter QR");
  const owner = new Client();
  let qrTokenAtT0 = null;
  {
    const noAuth = await owner.json("/api/counter/qr", { now: ist("2026-12-25", "10:00:00") });
    check("Counter QR needs owner login", noAuth.status === 401);

    const wrong = await owner.json("/api/owner/login", {
      method: "POST",
      body: { passcode: "wrong-passcode" },
    });
    check("Wrong owner passcode is rejected", wrong.status === 401);

    const login = await owner.json("/api/owner/login", {
      method: "POST",
      body: { passcode: OWNER_PASSCODE },
    });
    check("Correct owner passcode signs in", login.status === 200 && login.data?.ok === true);

    const qr1 = await owner.json("/api/counter/qr", { now: ist("2026-12-25", "10:00:00") });
    check("Counter QR is returned as SVG with a stamp link", qr1.status === 200 && qr1.data?.svg?.startsWith("<svg") && qr1.data?.url?.includes("/stamp?t="));
    qrTokenAtT0 = qr1.data?.token;

    const qr2 = await owner.json("/api/counter/qr", { now: ist("2026-12-25", "18:30:00") });
    check("Counter QR is the same at any time (one fixed QR)", qr2.status === 200 && qr2.data?.token === qrTokenAtT0 && qr2.data?.url === qr1.data?.url);
    check("Counter QR is not marked as expiring", qr2.data?.expiresAt === undefined);
  }

  async function freshToken(now) {
    const res = await owner.json("/api/counter/qr", { now });
    if (res.status !== 200 || !res.data?.token) throw new Error("Could not get QR token");
    return res.data.token;
  }

  // -------------------------------------------------------------------------
  section("Scenario 1: first scan");
  const asha = await loginCustomer("asha@example.com", "Asha Patil");
  let cardBeforeStamp = null;
  let cardAfterFirstStamp = null;
  {
    const noToken = await asha.json("/api/stamp", { method: "POST", body: {}, now: ist("2026-12-25", "10:00:00") });
    check("Signed-in page load without a scan returns 0 of 9", noToken.status === 200 && noToken.data?.reason === "no_scan" && noToken.data?.state?.card?.stamps === 0 && noToken.data?.state?.card_size === 9);
    check("Greeting time uses India time on the server (10:00 IST)", sameInstant(noToken.data?.state?.server_time, ist("2026-12-25", "10:00:00")), String(noToken.data?.state?.server_time));
    check("The card is sent to the phone as a signed token", typeof asha.card === "string" && asha.card.includes("."));
    cardBeforeStamp = asha.card;

    const token = await freshToken(ist("2026-12-25", "10:00:10"));
    const first = await asha.json("/api/stamp", { method: "POST", body: { token }, now: ist("2026-12-25", "10:00:10") });
    check("First scan prints a stamp straight away (1 of 9)", first.status === 200 && first.data?.ok === true && first.data?.reason === "stamped" && first.data?.state?.card?.stamps === 1 && first.data?.state?.card?.status === "active");
    check("Customer name and email come from the session", first.data?.user?.name === "Asha Patil" && first.data?.user?.email === "asha@example.com");
    check("Card shows 9 circles (card_size 9)", first.data?.state?.card_size === 9);
    check("The server returns the updated signed card", typeof first.data?.card === "string" && first.data.card !== cardBeforeStamp);
    cardAfterFirstStamp = asha.card;

    const reload = await asha.json("/api/stamp", { method: "POST", body: {}, now: ist("2026-12-25", "10:00:30") });
    check("Page reload keeps the card from the phone (still 1 of 9)", reload.data?.reason === "no_scan" && reload.data?.state?.card?.stamps === 1 && reload.data?.state?.already_stamped_today === true);
  }

  // -------------------------------------------------------------------------
  section("Scenario 2: second scan the same day");
  {
    const token = await freshToken(ist("2026-12-25", "10:05:00"));
    const second = await asha.json("/api/stamp", { method: "POST", body: { token }, now: ist("2026-12-25", "10:05:00") });
    check("Second scan same day is rejected with already_stamped", second.status === 200 && second.data?.ok === false && second.data?.reason === "already_stamped");
    check("Stamp count stays at 1", second.data?.state?.card?.stamps === 1);

    const retrySameToken = await asha.json("/api/stamp", { method: "POST", body: { token }, now: ist("2026-12-25", "10:05:20") });
    check("Retrying the same QR is also rejected", retrySameToken.data?.ok === false && retrySameToken.data?.reason === "already_stamped" && retrySameToken.data?.state?.card?.stamps === 1);

    // Just after midnight IST is a new India date (18:35 UTC is 00:05 IST next day).
    const lateToken = await freshToken(ist("2026-12-26", "00:05:00"));
    const afterMidnightClosed = await asha.json("/api/stamp", { method: "POST", body: { token: lateToken }, now: ist("2026-12-26", "00:05:00") });
    check("India date changes at midnight IST (00:05 IST is closed, not already stamped)", afterMidnightClosed.data?.reason === "closed" && afterMidnightClosed.data?.state?.already_stamped_today === false);
  }

  // -------------------------------------------------------------------------
  section("Scenario 2b: card lives on the phone and cannot be reused");
  {
    const token = await freshToken(ist("2026-12-25", "10:06:00"));
    const replay = await asha.json("/api/stamp", { method: "POST", body: { card: cardBeforeStamp, token }, now: ist("2026-12-25", "10:06:00") });
    check("An old copy of the card cannot add a second stamp the same day", replay.data?.ok === false && replay.data?.reason === "already_stamped");
    asha.card = cardAfterFirstStamp;

    const secondDevice = await loginCustomer("asha@example.com", "Asha Patil");
    const token2 = await freshToken(ist("2026-12-25", "10:07:00"));
    const cross = await secondDevice.json("/api/stamp", { method: "POST", body: { token: token2 }, now: ist("2026-12-25", "10:07:00") });
    check("Clearing phone data or using a second phone cannot add a second stamp the same day", cross.data?.ok === false && cross.data?.reason === "already_stamped" && cross.data?.state?.already_stamped_today === true);
  }

  // -------------------------------------------------------------------------
  section("Scenario 3: one fixed QR, server uses the scan time");
  {
    const ravi = await loginCustomer("ravi@example.com", "Ravi Kumar");
    const token = await freshToken(ist("2026-12-25", "10:00:10"));
    const scannedLater = await ravi.json("/api/stamp", {
      method: "POST",
      body: { token },
      now: ist("2026-12-27", "10:00:00"),
    });
    check("The same QR scanned on another day works and uses the scan time", scannedLater.data?.ok === true && scannedLater.data?.reason === "stamped" && scannedLater.data?.state?.card?.stamps === 1 && sameInstant(scannedLater.data?.state?.server_time, ist("2026-12-27", "10:00:00")));
    check("The stamp message tells the customer their count", scannedLater.data?.state?.card?.stamps === 1 && scannedLater.data?.state?.card_size === 9);

    const garbage = await ravi.json("/api/stamp", { method: "POST", body: { token: "not-a-real-token-123456" }, now: ist("2026-12-27", "10:06:00") });
    check("Made-up token is rejected and gives no stamp", garbage.data?.ok === false && garbage.data?.reason === "qr_expired" && garbage.data?.state?.card?.stamps === 1);

    // The same QR at closed time gives no stamp: the server uses the scan time.
    const closed = await ravi.json("/api/stamp", { method: "POST", body: { token }, now: ist("2026-12-27", "12:00:00") });
    check("The same QR scanned while closed gives no stamp", closed.data?.ok === false && closed.data?.reason === "closed" && closed.data?.state?.card?.stamps === 1);
  }

  // -------------------------------------------------------------------------
  section("Scenario 4: closed hours, Sundays and holidays");
  {
    const meera = await loginCustomer("meera@example.com", "Meera S");
    // Friday 22:00 IST: after 21:00 close. Next opening is Saturday 08:00 IST.
    const closedToken = await freshToken(ist("2026-12-25", "22:00:00"));
    const closed = await meera.json("/api/stamp", {
      method: "POST",
      body: { token: closedToken },
      now: ist("2026-12-25", "22:00:00"),
    });
    check("Scan after closing time is rejected with closed", closed.data?.ok === false && closed.data?.reason === "closed");
    check("No stamp is printed while closed", closed.data?.state?.card?.stamps === 0);
    check("Next opening is Saturday 08:00 IST", closed.data?.state?.business?.is_open === false && sameInstant(closed.data?.state?.business?.next_open_at, ist("2026-12-26", "08:00:00")), String(closed.data?.state?.business?.next_open_at));

    // Friday 07:00 IST: before opening. Next opening is today 08:00 IST.
    const earlyToken = await freshToken(ist("2026-12-25", "07:00:00"));
    const early = await meera.json("/api/stamp", {
      method: "POST",
      body: { token: earlyToken },
      now: ist("2026-12-25", "07:00:00"),
    });
    check("Scan before opening is closed and next opening is today 08:00 IST", early.data?.reason === "closed" && sameInstant(early.data?.state?.business?.next_open_at, ist("2026-12-25", "08:00:00")), String(early.data?.state?.business?.next_open_at));

    // Sunday 10:00 IST is open (09:00-11:00); Sunday 12:00 IST is closed.
    const sunOpen = await freshToken(ist("2026-12-27", "10:00:00"));
    const sunOk = await meera.json("/api/stamp", { method: "POST", body: { token: sunOpen }, now: ist("2026-12-27", "10:00:00") });
    check("Sunday 10:00 IST is open and prints a stamp", sunOk.data?.ok === true && sunOk.data?.state?.card?.stamps === 1);
    const sunClosed = await freshToken(ist("2026-12-27", "12:00:00"));
    const sunLater = await meera.json("/api/stamp", { method: "POST", body: { token: sunClosed }, now: ist("2026-12-27", "12:00:00") });
    check("Sunday 12:00 IST is closed (Sunday closes at 11:00)", sunLater.data?.reason === "closed" && sameInstant(sunLater.data?.state?.business?.next_open_at, ist("2026-12-28", "08:00:00")), String(sunLater.data?.state?.business?.next_open_at));

    // Owner adds a holiday for Monday 2026-12-28. Even 10:00 IST is closed.
    const holidaySet = await owner.json("/api/owner/settings", {
      method: "POST",
      body: { action: "set_holiday", date: "2026-12-28", label: "Festival", is_closed: true },
    });
    check("Owner can add a closed holiday", holidaySet.status === 200 && holidaySet.data?.ok === true && holidaySet.data?.settings?.holidays?.some((h) => h.holiday_date === "2026-12-28"));

    const holidayToken = await freshToken(ist("2026-12-28", "10:00:00"));
    const onHoliday = await meera.json("/api/stamp", { method: "POST", body: { token: holidayToken }, now: ist("2026-12-28", "10:00:00") });
    check("Holiday is closed even during normal hours", onHoliday.data?.reason === "closed" && onHoliday.data?.state?.business?.is_open === false);
    check("Holiday shows its label and the next opening (Tuesday 08:00 IST)", onHoliday.data?.state?.business?.today_label === "Festival" && sameInstant(onHoliday.data?.state?.business?.next_open_at, ist("2026-12-29", "08:00:00")), String(onHoliday.data?.state?.business?.next_open_at));

    // Special hours: open 10:00-12:00 on 2026-12-29.
    const specialSet = await owner.json("/api/owner/settings", {
      method: "POST",
      body: { action: "set_holiday", date: "2026-12-29", label: "Short day", is_closed: false, open_time: "10:00", close_time: "12:00" },
    });
    check("Owner can set special hours for one date", specialSet.data?.ok === true);
    const specialBefore = await freshToken(ist("2026-12-29", "09:30:00"));
    const beforeSpecial = await meera.json("/api/stamp", { method: "POST", body: { token: specialBefore }, now: ist("2026-12-29", "09:30:00") });
    check("Special hours: 09:30 IST is closed, opens today 10:00 IST", beforeSpecial.data?.reason === "closed" && sameInstant(beforeSpecial.data?.state?.business?.next_open_at, ist("2026-12-29", "10:00:00")), String(beforeSpecial.data?.state?.business?.next_open_at));
    const specialOpen = await freshToken(ist("2026-12-29", "10:30:00"));
    const duringSpecial = await meera.json("/api/stamp", { method: "POST", body: { token: specialOpen }, now: ist("2026-12-29", "10:30:00") });
    check("Special hours: 10:30 IST prints a stamp", duringSpecial.data?.ok === true && duringSpecial.data?.state?.card?.stamps === 2);

    // Validation.
    const badHours = await owner.json("/api/owner/settings", {
      method: "POST",
      body: { action: "set_hours", day_of_week: 1, is_closed: false, open_time: "21:00", close_time: "08:00" },
    });
    check("Owner hours with close before open are refused", badHours.status === 400 && badHours.data?.ok === false);

    // Clean up holidays and restore special day for later tests.
    const del1 = await owner.json("/api/owner/settings", { method: "POST", body: { action: "delete_holiday", date: "2026-12-28" } });
    const del2 = await owner.json("/api/owner/settings", { method: "POST", body: { action: "delete_holiday", date: "2026-12-29" } });
    check("Owner can remove holidays", del1.data?.ok === true && del2.data?.ok === true && del2.data?.settings?.holidays?.length === 0);

    // Owner closes a weekday: Wednesday closed.
    const closeWed = await owner.json("/api/owner/settings", {
      method: "POST",
      body: { action: "set_hours", day_of_week: 3, is_closed: true, open_time: "08:00", close_time: "21:00" },
    });
    check("Owner can set a weekly closed day", closeWed.data?.ok === true);
    const wedToken = await freshToken(ist("2026-12-30", "10:00:00"));
    const wedClosed = await meera.json("/api/stamp", { method: "POST", body: { token: wedToken }, now: ist("2026-12-30", "10:00:00") });
    check("Closed weekday rejects stamps and shows next opening (Thursday 08:00 IST)", wedClosed.data?.reason === "closed" && sameInstant(wedClosed.data?.state?.business?.next_open_at, ist("2026-12-31", "08:00:00")), String(wedClosed.data?.state?.business?.next_open_at));
    const reopenWed = await owner.json("/api/owner/settings", {
      method: "POST",
      body: { action: "set_hours", day_of_week: 3, is_closed: false, open_time: "08:00", close_time: "21:00" },
    });
    check("Owner can reopen the weekday", reopenWed.data?.ok === true);
  }

  // -------------------------------------------------------------------------
  section("Scenario 5: 9th scan and reward");
  const kiran = await loginCustomer("kiran@example.com", "Kiran Gowda");
  let rewardCode = null;
  {
    // 9 open days: 2026-12-25 .. 2027-01-02 (all open, 10:00 IST).
    const days = [
      "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29",
      "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02",
    ];
    let last = null;
    for (let i = 0; i < days.length; i += 1) {
      const now = ist(days[i], "10:00:00");
      const token = await freshToken(now);
      const res = await kiran.json("/api/stamp", { method: "POST", body: { token }, now });
      last = res;
      const expectedStamps = i + 1;
      const isNinth = i === 8;
      if (
        res.data?.ok !== true ||
        res.data?.state?.card?.stamps !== expectedStamps ||
        (isNinth && res.data?.reason !== "completed") ||
        (!isNinth && res.data?.reason !== "stamped")
      ) {
        check(`Stamp ${expectedStamps} of 9`, false, JSON.stringify(res.data?.reason));
      }
    }
    check("Stamps 1 to 8 count up, 9th scan completes the card", last?.data?.ok === true && last?.data?.reason === "completed" && last?.data?.state?.card?.stamps === 9 && last?.data?.state?.card?.status === "complete");
    rewardCode = last?.data?.state?.card?.redeem_code;
    check("Completed card has a unique code", typeof rewardCode === "string" && /^VR[A-R]{6}$/.test(rewardCode), String(rewardCode));
    check("Completed card stores the completion time (2 January 2027, 10:00 IST)", sameInstant(last?.data?.state?.card?.completed_at, ist("2027-01-02", "10:00:00")), String(last?.data?.state?.card?.completed_at));

    // Extra scan the next day before redemption: reward is still waiting, no new card.
    const nextDay = ist("2027-01-03", "10:00:00");
    const extraToken = await freshToken(nextDay);
    const extra = await kiran.json("/api/stamp", { method: "POST", body: { token: extraToken }, now: nextDay });
    check("Scanning again before redemption keeps the reward waiting (no 10th stamp)", extra.data?.ok === false && extra.data?.reason === "pending_redemption" && extra.data?.state?.card?.stamps === 9 && extra.data?.state?.card?.status === "complete");
  }

  // -------------------------------------------------------------------------
  section("Scenario 6: redeem twice");
  {
    const completeCard = kiran.card;
    const badCode = await kiran.json("/api/redeem", { method: "POST", body: { code: "VRAAAAAA" }, now: ist("2027-01-03", "10:05:00") });
    check("Wrong reward code does not redeem", badCode.data?.ok === false && badCode.data?.reason === "invalid_code" && badCode.data?.state?.card?.status === "complete");

    const first = await kiran.json("/api/redeem", { method: "POST", body: { code: rewardCode }, now: ist("2027-01-03", "10:10:00") });
    check("Staff pressing Redeemed works once", first.data?.ok === true && first.data?.reason === "redeemed");
    check("After redemption a new card starts at 0 of 9", first.data?.state?.card?.stamps === 0 && first.data?.state?.card?.status === "active" && first.data?.state?.card?.card_no === 2 && first.data?.state?.card?.redeem_code === null);
    check("After redemption the phone gets the new signed card", typeof first.data?.card === "string" && first.data.card !== completeCard);

    const second = await kiran.json("/api/redeem", { method: "POST", body: { code: rewardCode, card: completeCard }, now: ist("2027-01-03", "10:11:00") });
    check("Redeeming a second time is refused", second.data?.ok === false && second.data?.reason === "already_redeemed");
    check("Second redeem does not reset or add cards (still card 2 at 0)", second.data?.state?.card?.stamps === 0 && second.data?.state?.card?.card_no === 2);

    const againNoCode = await kiran.json("/api/redeem", { method: "POST", body: {}, now: ist("2027-01-03", "10:12:00") });
    check("Redeem without a complete card is refused", againNoCode.data?.ok === false);

    // New card can take a new stamp the same day it was redeemed (no stamp today yet).
    const sameDay = ist("2027-01-03", "10:30:00");
    const token = await freshToken(sameDay);
    const stamp = await kiran.json("/api/stamp", { method: "POST", body: { token }, now: sameDay });
    check("New card gets its first stamp on a new day (1 of 9)", stamp.data?.ok === true && stamp.data?.state?.card?.stamps === 1 && stamp.data?.state?.card?.card_no === 2);
  }

  // -------------------------------------------------------------------------
  section("Scenario 7: edited card is rejected");
  {
    const forger = await loginCustomer("forger@example.com", "Forger");
    const [payload, sig] = cardAfterFirstStamp.split(".");
    const obj = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    obj.s = 8;
    const forged = `${Buffer.from(JSON.stringify(obj), "utf8").toString("base64url")}.${sig}`;
    const now = ist("2027-01-03", "10:00:00");
    const token = await freshToken(now);
    const res = await forger.json("/api/stamp", { method: "POST", body: { card: forged, token }, now });
    check("An edited card token is ignored and starts at 1 of 9, not 9 of 9", res.data?.ok === true && res.data?.reason === "stamped" && res.data?.state?.card?.stamps === 1 && res.data?.state?.card?.status === "active" && cardAfterFirstStamp !== forged);
  }

  // -------------------------------------------------------------------------
  section("Auth and isolation");
  {
    const guest = new Client();
    const guestState = await guest.json("/api/stamp", { method: "POST", body: {}, now: ist("2026-12-25", "10:00:00") });
    check("Signed-out page load returns 401 auth_required with no token", guestState.status === 401 && guestState.data?.error === "auth_required" && guestState.data?.loginUrl === "/auth/login" && guestState.data?.tokenPresent === false);

    const guestToken = await freshToken(ist("2026-12-25", "10:00:00"));
    const guestScan = await guest.json("/api/stamp", { method: "POST", body: { token: guestToken }, now: ist("2026-12-25", "10:00:00") });
    check("First-time scan without login returns the Google sign-in link that keeps the scan", guestScan.status === 401 && guestScan.data?.loginUrl === `/auth/login?token=${encodeURIComponent(guestToken)}` && guestScan.data?.tokenPresent === true);

    const guestRedeem = await guest.json("/api/redeem", { method: "POST", body: {}, now: ist("2026-12-25", "10:00:00") });
    check("Redeem needs a signed-in customer", guestRedeem.status === 401);

    const other = await loginCustomer("other@example.com", "Other User");
    const otherRedeem = await other.json("/api/redeem", { method: "POST", body: { code: rewardCode }, now: ist("2027-01-03", "10:15:00") });
    check("Another customer cannot redeem someone else's reward", otherRedeem.data?.ok === false && otherRedeem.data?.reason === "not_found");

    const presser = await loginCustomer("presser@example.com", "Presser");
    const pressNow = ist("2027-01-04", "10:00:00");
    presser.cookies.pending_scan = await freshToken(pressNow);
    const loadOnly = await presser.json("/api/stamp", { method: "POST", body: {}, now: pressNow });
    check("A scan kept from sign-in gives no stamp until the button is pressed", loadOnly.data?.ok === false && loadOnly.data?.reason === "no_scan" && loadOnly.data?.state?.card?.stamps === 0);
    const pressed = await presser.json("/api/stamp", { method: "POST", body: { press: true }, now: pressNow });
    check("Pressing the button prints the stamp from the kept scan", pressed.data?.ok === true && pressed.data?.reason === "stamped" && pressed.data?.state?.card?.stamps === 1);
    const pressedAgain = await presser.json("/api/stamp", { method: "POST", body: { press: true }, now: pressNow });
    check("Pressing again the same day gives no second stamp", pressedAgain.data?.ok === false && pressedAgain.data?.reason === "already_stamped" && pressedAgain.data?.state?.card?.stamps === 1);

    const loggedOut = await asha.json("/api/test/logout", { method: "POST", body: {} });
    const afterLogout = await asha.json("/api/stamp", { method: "POST", body: {}, now: ist("2026-12-26", "10:00:00") });
    check("Signed-out customer loses access to the card", loggedOut.status === 200 && afterLogout.status === 401);
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  return failed;
}

/** Second server without STAMP_TEST_MODE: test routes must be closed. */
async function normalModeChecks() {
  section("Test routes and discounts are off in normal mode");
  const failedBefore = failed;
  const port = PORT + 1;
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"],
    {
      env: {
        ...process.env,
        NODE_ENV: "production",
        STAMP_TEST_MODE: "",
        OWNER_PASSCODE: "",
        DATABASE_URL: "",
        NEON_AUTH_BASE_URL: "",
        NEON_AUTH_COOKIE_SECRET: "",
        NEXT_PUBLIC_SITE_URL: "",
      },
      stdio: "ignore",
    },
  );

  try {
    const start = Date.now();
    let ready = false;
    while (Date.now() - start < 30000) {
      try {
        const res = await fetch(`${base}/stamp`);
        if (res.status < 500) {
          ready = true;
          break;
        }
      } catch {
        /* not up yet */
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    if (!ready) {
      check("Normal-mode server starts", false);
      return failed - failedBefore;
    }

    const login = await fetch(`${base}/api/test/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "x@example.com", name: "X" }),
    });
    check("Test login route returns 404 without test mode", login.status === 404);

    const logout = await fetch(`${base}/api/test/logout`, { method: "POST" });
    check("Test logout route returns 404 without test mode", logout.status === 404);

    const stamp = await fetch(`${base}/api/stamp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-now": ist("2026-12-25", "10:00:00") },
      body: "{}",
    });
    const stampJson = await stamp.json().catch(() => null);
    check("Normal mode has no test user (401 auth_required, test clock ignored)", stamp.status === 401 && stampJson?.error === "auth_required" && stampJson?.user === undefined);

    const qr = await fetch(`${base}/api/counter/qr`);
    const qrJson = await qr.json().catch(() => null);
    check("Counter QR refuses access when OWNER_PASSCODE is not set", qr.status === 503 && qrJson?.error === "owner_not_configured");

    const loginRedirect = await fetch(`${base}/auth/login`, { redirect: "manual" });
    check("Google login shows setup error redirect when Neon env is missing", loginRedirect.status === 303 && (loginRedirect.headers.get("location") || "").includes("error=setup"));
  } finally {
    child.kill();
  }
  return failed - failedBefore;
}

let exitCode = 1;
try {
  let failures = await main();
  server.kill();
  failures += await normalModeChecks();
  console.log(`\nTOTAL: ${passed} passed, ${failed} failed`);
  exitCode = failures === 0 ? 0 : 1;
} catch (error) {
  console.error("Test run crashed:", error);
  console.error(serverLog.slice(-3000));
  exitCode = 1;
} finally {
  server.kill();
  setTimeout(() => process.exit(exitCode), 300);
}
