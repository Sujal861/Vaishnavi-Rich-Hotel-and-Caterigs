# Vaishnavi Rich Hotel and Caterings

Website and digital stamp card for Vaishnavi Rich Hotel and Caterings, Ballari, Karnataka.

- Website: https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/
- Stack: Next.js (App Router) + Supabase (Postgres + Google sign-in), free tiers, deployed on Vercel.

## What is in this repo

| Path | What it is |
| --- | --- |
| `public/` | Existing static website: `index.html`, `terms.html`, `privacy.html`, `photo-credits.html`, `robots.txt`, `sitemap.xml`, `assets/`. Served at `/` and static URLs. |
| `app/stamp` | Customer stamp card. The counter QR opens `/stamp?t=...`. |
| `app/counter` | Counter screen: one fixed big QR. Needs the owner passcode. |
| `app/owner` | Owner settings: weekly opening hours, holidays, special hours. Needs the owner passcode. |
| `app/auth/*` | Google sign-in start, callback and sign-out (Supabase). |
| `app/api/*` | Server routes: `stamp`, `redeem`, `counter/qr`, `owner/*`. Test-only routes live under `api/test/*`. |
| `supabase/schema.sql` | Shop settings: hours, holidays, card size, and the small server-side gates (one stamp per day, used reward codes). No customer cards or personal data. |
| `lib/` | Server code: signed phone card (`card.ts`), stamp rules (`stamp-service.ts`), store, QR tokens, India-time formatting, English/Kannada text, sound. |
| `scripts/test-stamp-flow.mjs` | Automated end-to-end test for all rules. |

## How it works

1. The customer scans the QR on `/counter`. It opens `/stamp?t=<token>`.
2. First time only: Google sign-in through Supabase. The session cookie keeps them signed in.
3. The **stamp card lives on the customer's phone**, in `localStorage`, as a signed token. The signature
   uses a server secret, so the customer cannot add stamps or edit the card. A new phone or cleared browser
   data starts a new card at 0.
4. The page sends the QR token and the signed card to `/api/stamp`. The server checks, all on the server
   (India time, `Asia/Kolkata`):
   - Counter QR: one fixed signed token. The server uses the time of the scan (India time), so the
     same QR works on any day and gives no stamp while closed.
   - Opening hours and holidays: `app_business_status` reads `business_hours` and `holidays`. Closed = no stamp.
   - One stamp per customer per India date: `app_claim_stamp_day` stores an opaque key (HMAC of the sign-in
     id) with the last stamp date. This also blocks restoring an old copy of the card or using a second phone.
   - 9th stamp: the signed card becomes `complete` with a unique code (`VR` + 6 letters).
   - Redeem: the code comes from the signed card. `app_claim_reward` stores only a one-way hash of the code;
     a second press returns `already_redeemed`. The customer gets a new signed card at 0 of 9.
5. The phone's clock is never used for rules. The server uses its own time.
6. Staff never look up a customer. The customer shows the card on their phone, and the reward screen when
   the card is full.

Data kept by the owner: **no names, emails, phone numbers or stamp history.** The database keeps opening
hours, holidays, the card size, one opaque key with the last stamp date (to block a second stamp the same
day), and hashes of codes already redeemed. Supabase Auth keeps the customer's Google sign-in so they stay
signed in. The stamp count and card number exist only on the customer's phone.

Security: the site server uses the Supabase service role key. RLS is on for all tables and `anon` /
`authenticated` have no access. The QR and card secrets never leave the server. `/owner` and `/counter` use
an owner passcode cookie (HttpOnly, HMAC-signed, 30 days).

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
   the tables (`stamp_settings`, `business_hours`, `holidays`, `stamp_days`, `redeemed_codes`), the
   default hours (Mon–Sat 8:00–21:00, Sun 9:00–11:00, India time) and the functions. If an older schema
   was run before, it also removes the old customer card tables.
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
  open on the counter phone or tablet. Print it or keep the screen open. The QR stays the same.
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
