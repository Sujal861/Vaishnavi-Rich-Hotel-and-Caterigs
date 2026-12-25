# Vaishnavi Rich Hotel and Caterings

Website and digital stamp card for Vaishnavi Rich Hotel and Caterings, Ballari, Karnataka.

- Website: https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/
- Stack: Next.js (App Router) + Supabase (Postgres + Google sign-in), free tiers, deployed on Vercel.

## What is in this repo

| Path | What it is |
| --- | --- |
| `public/` | Existing static website: `index.html`, `terms.html`, `privacy.html`, `photo-credits.html`, `robots.txt`, `sitemap.xml`, `assets/`. Served at `/` and static URLs. |
| `app/stamp` | Customer stamp card. The counter QR opens `/stamp?t=...`. |
| `app/counter` | Counter screen: big QR that changes every 60 seconds. Needs the owner passcode. |
| `app/owner` | Owner settings: weekly opening hours, holidays, special hours. Needs the owner passcode. |
| `app/auth/*` | Google sign-in start, callback and sign-out (Supabase). |
| `app/api/*` | Server routes: `stamp`, `redeem`, `counter/qr`, `owner/*`. Test-only routes live under `api/test/*`. |
| `supabase/schema.sql` | Tables, indexes and Postgres functions that enforce every stamp rule. |
| `lib/` | Server code: store, QR tokens, India-time formatting, English/Kannada text, sound. |
| `scripts/test-stamp-flow.mjs` | Automated end-to-end test for all rules. |

## How it works

1. The customer scans the QR on `/counter`. It opens `/stamp?t=<token>`.
2. First time only: Google sign-in through Supabase. The session cookie keeps them signed in.
3. The page posts the token to `/api/stamp`. The server checks the HMAC token (60-second window, current or
   previous window only). If valid, the Postgres function `app_record_stamp` prints one stamp.
4. Rules, all on the server (India time, `Asia/Kolkata`):
   - One stamp per customer per day: unique `(user_id, stamp_date)` plus a check inside `app_record_stamp`.
   - One open card per customer: partial unique index; a new card is made only when the old one is redeemed.
   - Opening hours and holidays: `app_business_status` reads `business_hours` and `holidays`. Closed = no stamp.
   - 9th stamp: card becomes `complete` with a unique code (`VR` + 6 letters).
   - Redeem: `app_redeem` marks the card `redeemed` and opens a new card at 0 of 9. A second press returns
     `already_redeemed`.
5. The phone's clock is never used for rules. The server passes its own `now()` to Postgres.

Security: the site server uses the Supabase service role key. RLS is on for all tables and `anon` /
`authenticated` have no access. The QR secret never leaves the server. `/owner` and `/counter` use an
owner passcode cookie (HttpOnly, HMAC-signed, 30 days).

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

### 1. Supabase project

1. Create a project at https://supabase.com (free plan). Region: Mumbai or Singapore.
2. Open **SQL Editor → New query**, paste all of `supabase/schema.sql`, and press **Run**. This creates
   the tables, the default hours (Mon–Sat 8:00–21:00, Sun 9:00–11:00, India time) and the functions.
3. Open **Project Settings → API** and copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY` (server only, never share)

### 2. Google sign-in

1. Open https://console.cloud.google.com → **APIs & Services → OAuth consent screen**. Choose External,
   app name “Vaishnavi Rich Hotel and Caterings”, add your email. Add scope `email` and `profile`.
   Publish the app (or add each test user under **Audience → Test users** while in testing).
2. Go to **Credentials → Create credentials → OAuth client ID → Web application**.
   - Authorized JavaScript origins:
     - `https://<YOUR-PROJECT-REF>.supabase.co`
     - `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app`
     - `http://localhost:3000`
   - Authorized redirect URI:
     - `https://<YOUR-PROJECT-REF>.supabase.co/auth/v1/callback`
3. In Supabase: **Authentication → Providers → Google**: enable it, paste the Client ID and Client Secret,
   save.
4. In Supabase: **Authentication → URL Configuration**:
   - Site URL: `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app`
   - Redirect URLs: add
     - `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/auth/callback`
     - `http://localhost:3000/auth/callback`

### 3. Environment variables

Local: copy `.env.example` to `.env.local` and fill it in.

| Variable | Where to use it | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Local + Vercel | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Local + Vercel | Supabase `anon` public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Local + Vercel | Supabase `service_role` key (secret) |
| `OWNER_PASSCODE` | Local + Vercel | Long random passcode for `/owner` and `/counter` |
| `NEXT_PUBLIC_SITE_URL` | Vercel | `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app` |

Never set `STAMP_TEST_MODE` on Vercel. It is only for `npm test`.

### 4. Vercel

The repo now has `package.json` and `vercel.json` (`"framework": "nextjs"`), so the existing Vercel project
builds it as Next.js. The old static pages are served from `public/`.

Option A: GitHub (same as today)

```bash
git add -A
git commit -m "Add digital stamp card with Supabase and Vercel"
git push origin main
```

Then in Vercel → your project → **Settings → Build and Deployment**: Framework Preset = **Next.js**
(usually automatic with `vercel.json`), Root Directory = `./`, Build Command = `next build`. Add the five
environment variables under **Settings → Environment Variables**, then redeploy (or push).

Option B: Vercel CLI (already logged in as `sujal861` on this machine)

```bash
vercel link
vercel env add NEXT_PUBLIC_SUPABASE_URL production
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add OWNER_PASSCODE production
vercel env add NEXT_PUBLIC_SITE_URL production
vercel --prod
```

Then open these pages on the deployed site:

- `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/owner` → enter `OWNER_PASSCODE` → check hours.
- `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/counter` → enter `OWNER_PASSCODE` → leave this
  open on the counter phone or tablet. The QR changes every 60 seconds.
- Scan the QR with a phone camera → `/stamp?t=...` → Google sign-in → first stamp prints.
- `/` is the hotel website; its menu now has a **Stamp card** link.

## For the owner

- Change opening hours and holidays at `/owner` (same data drives stamps and the “We're closed” screen).
- Keep the website hours in `public/assets/js/config.js` the same as `/owner`. The static site's “Open now”
  badge uses `config.js`; the stamp card uses the database.
- `/counter` is the QR screen. Press **Lock screen** when you leave the counter device.

## Tests

`npm test` starts the production build with `STAMP_TEST_MODE=1` and runs `supabase/schema.sql` in PGlite
(Postgres in WebAssembly), so the real SQL functions are tested. It covers:

1. First scan → stamp 1 of 9.
2. Second scan same day → “already stamped”, count stays 1. India-date rollover at midnight IST.
3. Old QR (two windows old) → expired, no stamp. Previous window still accepted just after the change.
4. Closed hours (before open, after close, Sunday hours, closed weekday), owner holidays, special hours,
   and validation of owner input.
5. 9th scan → complete card, unique code, completion time; extra scan before redemption keeps the reward
   waiting.
6. Redeem once → new card 0 of 9; redeem twice → refused, no extra card. Wrong code refused. Other
   customers cannot redeem someone else's code.
7. Owner passcode and QR rotation (same inside 60 s, changes after 60 s). Signed-out guards. Test routes
   return 404 when test mode is off.
