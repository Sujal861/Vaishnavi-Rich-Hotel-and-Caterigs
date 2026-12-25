/* ------------------------------------------------------------------
   VAISHNAVI RICH HOTEL AND CATERINGS - SITE SETTINGS
   Change these values to make the site yours. Then save this file.
   See DAILY-UPDATE.md for the daily update routine.

   whatsappNumber   : digits only, with country code (no +, no spaces).
                      Example: "919876543210". Leave empty to hide WhatsApp.
   phone            : number shown on the site. Example: "+91 98765 43210"
   email            : business email. Used for enquiries and shown in Visit.
   address          : shown in the Visit section.
   hours            : shown in the Visit section.
   hoursSchedule    : opening and closing times for the Open now status.
                      Use 24-hour times. Keys are mon, tue, wed, thu, fri, sat, sun.
   holidayHours     : closed days or special hours. Examples:
                      { date: "2027-01-01", label: "New Year", closed: true }
                      { date: "2027-01-01", label: "New Year", open: "08:00", close: "13:00" }
   mapsUrl          : Google Maps listing link. Shows the "Get directions" button.
   googleReviewsUrl : Google listing link with reviews. Leave empty to hide.
   googleReviews    : real Google reviews copied by the owner. Leave empty to hide.
                      Example: { quote: "Fresh food and fast service.", author: "Ravi K." }
   web3formsAccessKey : Web3Forms access key. It sends each enquiry to the email
                      above. Leave empty to open the visitor's email app.
   dailySpecial     : today's rice and evening specials. Leave a field empty
                      to hide it. Example: { rice: "Lemon rice", evening: "Mysore bonda" }
   ------------------------------------------------------------------ */
window.VAISHNAVI_CONFIG = {
  brandName: "Vaishnavi Rich Hotel and Caterings",
  whatsappNumber: "",
  phone: "+91 8217856522",
  email: "sujalguptab0@gmail.com",
  address: "4WRJ+QJC, KC Rd, Agadi Mareppa Compound, Old Katte Gudda, Cowl Bazaar, Ballari, Karnataka 583101",
  hours: "Monday to Saturday: 8 am to 9 pm. Sunday: 9 am to 11 am.",
  hoursSchedule: {
    mon: { open: "08:00", close: "21:00" },
    tue: { open: "08:00", close: "21:00" },
    wed: { open: "08:00", close: "21:00" },
    thu: { open: "08:00", close: "21:00" },
    fri: { open: "08:00", close: "21:00" },
    sat: { open: "08:00", close: "21:00" },
    sun: { open: "09:00", close: "11:00" }
  },
  holidayHours: [],
  mapsUrl: "https://www.google.com/maps?q=15.141938,76.931516",
  googleReviewsUrl: "https://www.google.com/maps?q=15.141938,76.931516",
  googleReviews: [],
  web3formsAccessKey: "1dc1aeae-774f-4ff9-9ca7-9cbe6792284d",
  dailySpecial: { rice: "", evening: "" },
  lastUpdated: "",
  cateringPricePerGuest: "180"
};
