# Vaishnavi Rich Hotel and Caterings

A static website for Vaishnavi Rich Hotel and Caterings, Ballari, Karnataka, India.

## Files

- `index.html` - main website
- `terms.html` - terms of service draft
- `privacy.html` - privacy policy draft
- `photo-credits.html` - photo license credits
- `assets/css/` - styles
- `assets/js/` - scripts and config
- `assets/images/` - food and store photos
- `DAILY-UPDATE.md` - daily update checklist for the owner

## Setup

Install dependencies:

```bash
npm install
```

## Run locally

Open `index.html` in a browser, or run a local server:

```bash
npm run dev
```

Then open `http://127.0.0.1:4173`.

## Analytics

The site uses [Vercel Web Analytics](https://vercel.com/docs/analytics) via the `@vercel/analytics` package. The analytics script is loaded via ESM imports from jsDelivr CDN and automatically tracks page views when deployed to Vercel.

## Notes

- Contact details, hours, map link, and Web3Forms key are in `assets/js/config.js`.
- Legal pages are drafts and need review before publication.
- Daily specials are empty until the owner adds them in `assets/js/config.js`.
