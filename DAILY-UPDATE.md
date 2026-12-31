# Daily update guide for Vaishnavi Rich Hotel and Caterings

This file is for the owner. It is not part of the public website.

## Stamp card: opening hours and holidays

1. Open `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/owner` on any phone.
2. Enter the owner passcode.
3. Weekly hours: change Opens / Closes for a day, tick Closed for a weekly holiday, then press Save.
4. One-day holiday: pick the date, type a name, tick Closed all day, press Add day.
5. Short festival day: pick the date, untick Closed all day, set Opens and Closes, press Add day.
6. Remove a holiday with the Remove button.
7. Keep these hours the same as `hoursSchedule` in `assets/js/config.js` (the main website shows its own
   Open now badge from that file).
8. All stamp times use India time (Asia/Kolkata).

## Stamp card: counter QR

1. Open `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/counter` on the counter phone or tablet.
2. Enter the owner passcode. Keep the screen open and charged.
3. The QR stays the same. You can keep the screen open or print the QR and put it at the counter.
4. Customers scan it with the phone camera, or open the stamp page and tap the Scan QR button to use the phone camera inside the page. Do not scan with WhatsApp or another app camera: Google sign-in does not work there. If a customer opens the link inside an app, the stamp page shows a button to open it in Chrome. First time, they sign in with Google. On the stamp page they tap Scan QR and point the camera at the counter QR. The press picture stamps the card by itself; the customer sees "Stamp added!" with the new count. The card is saved on the customer's own phone. The shop does not keep customer names, emails, phone numbers or stamp history.
4a. On the counter screen, the link under the QR must start with `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/stamp?t=`. If it shows localhost or an old Vercel link, close the tab, open `https://vaishnavi-rich-hotel-and-caterigs-nine.vercel.app/counter` and sign in again.
5. When a customer shows the full-screen free meal code, give the free rice, sambar and mirchi, then press
   Redeemed on their phone. It works once. Their next card starts at 0 of 9.
6. If a customer clears browser data or changes phone, their card starts again at 0. Staff cannot look up or restore a card.
6. Press Lock screen when the counter device is not in use.

## Daily special

1. Open `assets/js/config.js` (in `public/assets/js/config.js`).
2. Find `dailySpecial`.
3. Set today's rice special and evening special.

Example:

```js
dailySpecial: { rice: "Lemon rice", evening: "Mysore bonda" }
```

4. Leave a field empty to hide it.

Example:

```js
dailySpecial: { rice: "", evening: "Mirchi bajji" }
```

5. Save the file.
6. Refresh the website and check the menu section. It should show a line such as "Today's Rice special: Lemon rice. Evening special: Mysore bonda."
7. Clear the fields when the special is no longer available.

## Last updated date

1. Open `public/assets/js/config.js`.
2. Set `lastUpdated` to today's date, for example `"17 December 2026"`.
3. Save the file. The footer will show the date.
4. Update it whenever you change the menu or prices.

## Prices

1. Menu prices are in `public/index.html` inside each menu card.
2. Catering base price is in `public/assets/js/config.js` as `cateringPricePerGuest`.
3. Change the number and save the file. The estimate on the enquiry form will update.
4. Tell the customer the final price can be negotiated on the call.

## Analytics

1. Page views and button clicks are counted by Vercel Web Analytics.
2. This works only on the Vercel site, not on a local preview.
3. Open the Vercel project, go to Analytics, and click Enable if it is off.
4. If no data shows after 30 seconds, check for content blockers and visit another page.

## Website hours and holiday hours

1. Open `public/assets/js/config.js`.
2. Check `hours`, `hoursSchedule`, and `holidayHours`.
3. `hours` is the text shown in the Visit section.
4. `hoursSchedule` sets the Open now and Closed now status. Use 24-hour times.
5. Add a closed day to `holidayHours` as `{ date: "2027-01-01", label: "New Year", closed: true }`.
6. Add special hours as `{ date: "2027-01-01", label: "New Year", open: "08:00", close: "13:00" }`.
7. Update the opening hours in the page data in `public/index.html` too. Search for `openingHoursSpecification`.
8. Keep the same hours on the Google listing and on `/owner`.
9. Add one-day stamp holidays on `/owner` too (see the Stamp card section above).

## Google reviews

1. Set `googleReviewsUrl` in `public/assets/js/config.js` to the Google listing link.
2. To show review quotes on the site, copy real reviews from Google into `googleReviews`.
3. Use the form `{ quote: "Review text", author: "Name" }`.
4. Leave `googleReviews` empty to show only the Google link.
5. Do not write or edit reviews yourself.

## Weekly check

1. Check phone, email, address, and hours in `public/assets/js/config.js` and on `/owner`.
2. Check that the "Get directions" link opens the correct Google Maps listing.
3. Send one test catering enquiry from the website and confirm it reaches the business email.
4. If WhatsApp is used, set `whatsappNumber` in `public/assets/js/config.js` and test the WhatsApp link.
5. Check the photo credits page after adding or changing photos.
6. Check the terms and privacy pages before publishing any change to the form or analytics.
7. On the counter device, open `/counter` and check that the QR is showing.

## If something looks wrong

1. Open the browser console and look for errors.
2. Check that `public/assets/js/config.js` has valid commas and quotes.
3. Restore the last working copy of the changed file.
4. On `/stamp`, check the internet connection. The stamp card needs internet to reach the server.
