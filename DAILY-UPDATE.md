# Daily update guide for Vaishnavi Rich Hotel and Caterings

This file is for the owner. It is not part of the public website.

## Daily special

1. Open `assets/js/config.js`.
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

1. Open `assets/js/config.js`.
2. Set `lastUpdated` to today's date, for example `"17 December 2026"`.
3. Save the file. The footer will show the date.
4. Update it whenever you change the menu or prices.

## Prices

1. Menu prices are in `index.html` inside each menu card.
2. Catering base price is in `assets/js/config.js` as `cateringPricePerGuest`.
3. Change the number and save the file. The estimate on the enquiry form will update.
4. Tell the customer the final price can be negotiated on the call.

## Analytics

1. Page views and button clicks are counted by Vercel Web Analytics.
2. This works only on the Vercel site, not on a local preview.
3. Open the Vercel project, go to Analytics, and click Enable if it is off.
4. If no data shows after 30 seconds, check for content blockers and visit another page.

## Hours and holiday hours

1. Open `assets/js/config.js`.
2. Check `hours`, `hoursSchedule`, and `holidayHours`.
3. `hours` is the text shown in the Visit section.
4. `hoursSchedule` sets the Open now and Closed now status. Use 24-hour times.
5. Add a closed day to `holidayHours` as `{ date: "2027-01-01", label: "New Year", closed: true }`.
6. Add special hours as `{ date: "2027-01-01", label: "New Year", open: "08:00", close: "13:00" }`.
7. Update the opening hours in the page data in `index.html` too. Search for `openingHoursSpecification`.
8. Keep the same hours on the Google listing.

## Google reviews

1. Set `googleReviewsUrl` in `assets/js/config.js` to the Google listing link.
2. To show review quotes on the site, copy real reviews from Google into `googleReviews`.
3. Use the form `{ quote: "Review text", author: "Name" }`.
4. Leave `googleReviews` empty to show only the Google link.
5. Do not write or edit reviews yourself.

## Weekly check

1. Check phone, email, address, and hours in `assets/js/config.js`.
2. Check that the "Get directions" link opens the correct Google Maps listing.
3. Send one test catering enquiry from the website and confirm it reaches the business email.
4. If WhatsApp is used, set `whatsappNumber` in `assets/js/config.js` and test the WhatsApp link.
4. Check the photo credits page after adding or changing photos.
5. Check the terms and privacy pages before publishing any change to the form or analytics.

## If something looks wrong

1. Open the browser console and look for errors.
2. Check that `assets/js/config.js` has valid commas and quotes.
3. Restore the last working copy of the changed file.
```