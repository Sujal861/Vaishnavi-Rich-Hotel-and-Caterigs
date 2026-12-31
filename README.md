# Vaishnavi Rich Hotel and Caterings

Website and digital stamp card for Vaishnavi Rich Hotel and Caterings, Ballari, Karnataka.

- Website: https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/
- Stack: Next.js (App Router) + Neon (Postgres + Neon Auth for Google sign-in), free tiers, deployed on Vercel.

## What is in this repo

| Path | What it is |
| --- | --- |
| `public/` | Existing static website: `index.html`, `terms.html`, `privacy.html`, `photo-credits.html`, `robots.txt`, `sitemap.xml`, `assets/`. Served at `/` and static URLs. |
| `app/stamp` | Customer stamp card. The counter QR opens `/stamp?t=...`. |
| `app/counter` | Counter screen: one fixed big QR. Needs the owner passcode. |
| `app/owner` | Owner settings: weekly opening hours, holidays, special hours. Needs the owner passcode. |
| `app/neon` | Owner-only data view: signed-in customers (Neon Auth), stamp records, redeemed codes, hours. Needs the owner passcode. |
| `app/auth/*` | Google sign-in start, callback and sign-out (Neon Auth). |
| `app/api/*` | Server routes: `stamp`, `redeem`, `counter/qr`, `owner/*`, and `auth/*` (Neon Auth proxy). Test-only routes live under `api/test/*`. |
| `db/schema.sql` | Shop settings: hours, holidays, card size, and the small server-side gates (one stamp per day, used reward codes). No customer cards or personal data. |
| `lib/` | Server code: signed phone card (`card.ts`), stamp rules (`stamp-service.ts`), store, QR tokens, India-time formatting, English/Kannada text, sound. |
| `scripts/test-stamp-flow.mjs` | Automated end-to-end test for all rules. |
| `scripts/apply-schema.mjs` | Applies `db/schema.sql` to the Neon database. |

## How it works

1. The customer scans the QR on `/counter`. It opens `/stamp?t=<token>`.
2. First time only: Google sign-in through Neon Auth. The session cookie keeps them signed in.
3. The card shows a **Scan QR** button. The customer taps it, points the camera at the counter QR, and `/api/stamp` adds the stamp at once. The isometric stamping press (react-isokit) then plays the press stroke: the ram comes down, the part counter rolls on. A scan kept from Google sign-in prints the stamp when the page loads.
4. The **stamp card lives on the customer's phone**, in `localStorage`, as a signed token. The signature
   uses a server secret, so the customer cannot add stamps or edit the card. A new phone or cleared browser
   data starts a new card at 0.
5. The page sends the QR token and the signed card to `/api/stamp`. The server checks, all on the server
   (India time, `Asia/Kolkata`):
   - Counter QR: one fixed signed token. The server uses the time of the scan (India time), so the
     same QR works on any day and gives no stamp while closed.
   - Opening hours and holidays: `app_business_status` reads `business_hours` and `holidays`. Closed = no stamp.
   - One stamp per customer per India date: `app_claim_stamp_day` stores an opaque key (HMAC of the sign-in
     id) with the last stamp date. This also blocks restoring an old copy of the card or using a second phone.
   - 9th stamp: the signed card becomes `complete` with a unique code (`VR` + 6 letters).
   - Redeem: the code comes from the signed card. `app_claim_reward` stores only a one-way hash of the code;
     a second press returns `already_redeemed`. The customer gets a new signed card at 0 of 9.
6. The phone's clock is never used for rules. The server uses its own time.
7. Staff never look up a customer. The customer shows the card on their phone, and the reward screen when
   the card is full.

Data kept by the owner: **no names, emails, phone numbers or stamp history.** The database keeps opening
hours, holidays, the card size, one opaque key with the last stamp date (to block a second stamp the same
day), and hashes of codes already redeemed. Neon Auth keeps the customer's Google sign-in so they stay
signed in. The stamp count and card number exist only on the customer's phone.

Security: the site server uses the Neon database connection string (`DATABASE_URL`). RLS is on for all
shop tables. The QR and card secrets never leave the server. `/owner` and `/counter` use an owner passcode
cookie (HttpOnly, HMAC-signed, 30 days).

## Commands

```bash
npm install
npm run dev          # http://127.0.0.1:3000 (needs .env.local)
npm run build
npm test             # build first: runs the 6 stamp scenarios + more against the real SQL rules
npm run typecheck
```

`/stamp` greets with India time, shows the meal time (breakfast / lunch / snacks / dinner), supports
English and Kannada, and plays a Web Audio stamp sound (no audio file). If the browser blocks autoplay,
the sound plays on the first tap.

## Setup steps (free tiers)

### 1. Neon database and Neon Auth

The Vercel project already has the Neon integration installed. The resource is named `sTAMPS`. It sets
`DATABASE_URL`, `NEON_AUTH_BASE_URL` and the other Neon variables on Vercel.

1. Apply the schema: `node scripts/apply-schema.mjs` (reads `DATABASE_URL` from `.env.local`), or paste
   all of `db/schema.sql` into the Neon console SQL Editor and press **Run**. It creates the tables
   (`stamp_settings`, `business_hours`, `holidays`, `stamp_days`, `redeemed_codes`), the default hours
   (Mon-Sat 8:00-21:00, Sun 9:00-11:00, India time) and the functions. Safe to run again.
2. In the Neon console: **Settings -> Better Auth**.
   - Copy **Auth URL** to `NEON_AUTH_BASE_URL`.
   - Under **Domains**, add `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app` (localhost is
     already allowed). OAuth sign-in fails without this.
   - Under **OAuth providers**, Google is on with Neon shared keys (development use). For production,
     add your own Google OAuth client ID and secret there: create a Web application client in Google Cloud
     with redirect URI `<NEON_AUTH_BASE_URL>/callback/google`.
3. Set `NEON_AUTH_COOKIE_SECRET` to a random value of 32 or more characters and keep it the same on
   local and Vercel.

### 2. Environment variables

Local: copy `.env.example` to `.env.local` and fill it in.

| Variable | Where to use it | Value |
| --- | --- | --- |
| `DATABASE_URL` | Local + Vercel | Neon pooled connection string |
| `NEON_AUTH_BASE_URL` | Local + Vercel | Neon Auth URL (`.../neondb/auth`) |
| `NEON_AUTH_COOKIE_SECRET` | Local + Vercel | Random secret, 32+ characters |
| `OWNER_PASSCODE` | Local + Vercel | Long random passcode for `/owner` and `/counter` |
| `NEXT_PUBLIC_SITE_URL` | Vercel | `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app` |

Never set `STAMP_TEST_MODE` on Vercel. It is only for `npm test`.

### 3. Google OAuth (optional, for production consent screen)

Neon shared Google keys work right away. To show the hotel name on the Google consent screen instead of
Neon: create an OAuth client in Google Cloud (**Credentials -> OAuth client ID -> Web application**),
add redirect URI `<NEON_AUTH_BASE_URL>/callback/google`, then paste the Client ID and Client Secret in
Neon **Settings -> Better Auth -> OAuth providers -> Google**.

### 4. Vercel

The repo now has `package.json` and `vercel.json` (`"framework": "nextjs"`), so the existing Vercel project
builds it as Next.js. The old static pages are served from `public/`.

Option A: GitHub (same as today)

```bash
git add -A
git commit -m "Add digital stamp card with Neon and Vercel"
git push origin main
```

Then in Vercel → your project → **Settings → Build and Deployment**: Framework Preset = **Next.js**
(usually automatic with `vercel.json`), Root Directory = `./`, Build Command = `next build`. Add the five
environment variables under **Settings → Environment Variables**, then redeploy (or push).

Option B: Vercel CLI (already logged in as `sujal861` on this machine)

```bash
vercel link
vercel install neon --name stamps --plan free
vercel env add NEON_AUTH_COOKIE_SECRET production
vercel env add OWNER_PASSCODE production
vercel env add NEXT_PUBLIC_SITE_URL production
vercel --prod
```

Then open these pages on the deployed site:

- `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/owner` → enter `OWNER_PASSCODE` → check hours.
- `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/counter` → enter `OWNER_PASSCODE` → leave this
  open on the counter phone or tablet. Print it or keep the screen open. The QR stays the same.
- Scan the QR with a phone camera → `/stamp?t=...` → Google sign-in → first stamp prints.
- `/` is the hotel website; its menu now has a **Stamp card** link.

## For the owner

- Change opening hours and holidays at `/owner` (same data drives stamps and the “We're closed” screen).
- Keep the website hours in `public/assets/js/config.js` the same as `/owner`. The static site's “Open now”
  badge uses `config.js`; the stamp card uses the database.
- `/counter` is the QR screen. Press **Lock screen** when you leave the counter device.

## Tests

`npm test` starts the production build with `STAMP_TEST_MODE=1` and runs `db/schema.sql` in PGlite
(Postgres in WebAssembly), so the real SQL functions are tested. It covers:

1. First scan → stamp 1 of 9. The card comes back as a signed token for the phone, and a reload keeps it.
2. Second scan same day → “already stamped”, count stays 1. India-date rollover at midnight IST.
   An old copy of the card, cleared phone data or a second phone cannot add a stamp the same day.
3. One fixed QR: the same token works on another day and uses the scan time. A made-up token is
   rejected, and the same QR while closed gives no stamp.
4. Closed hours (before open, after close, Sunday hours, closed weekday), owner holidays, special hours,
   and validation of owner input.
5. 9th scan → complete card, unique code, completion time; extra scan before redemption keeps the reward
   waiting. An edited card token is rejected and starts at 1 of 9.
6. Redeem once → new card 0 of 9; redeem twice → refused, no extra card. Wrong code refused. Other
   customers cannot redeem someone else's code.
7. Owner passcode and the fixed counter QR (same token at any time). Signed-out guards. Test routes
   return 404 when test mode is off.
