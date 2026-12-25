import type { Lang } from "./i18n";

export const IST_TIMEZONE = "Asia/Kolkata";

const pad2 = (n: number) => String(n).padStart(2, "0");

export interface IstParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dow: number;
  dateKey: string;
  minutes: number;
}

/** Break a date into India Standard Time parts, whatever the phone or server timezone is. */
export function istParts(date: Date): IstParts {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return {
    year,
    month,
    day,
    hour,
    minute,
    second: Number(parts.second),
    dow,
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
    minutes: hour * 60 + minute,
  };
}

export type GreetingKey = "morning" | "afternoon" | "evening";
export type MealKey = "breakfast" | "lunch" | "snacks" | "dinner" | "none";

export function greetingKey(hour: number): GreetingKey {
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

/** Current meal time from the India clock. */
export function mealKey(hour: number, minute: number): MealKey {
  const m = hour * 60 + minute;
  if (m >= 6 * 60 && m < 11 * 60 + 30) return "breakfast";
  if (m >= 11 * 60 + 30 && m < 15 * 60) return "lunch";
  if (m >= 15 * 60 && m < 18 * 60 + 30) return "snacks";
  if (m >= 18 * 60 + 30 && m < 22 * 60) return "dinner";
  return "none";
}

const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_KN = [
  "ಜನವರಿ", "ಫೆಬ್ರವರಿ", "ಮಾರ್ಚ್", "ಏಪ್ರಿಲ್", "ಮೇ", "ಜೂನ್",
  "ಜುಲೈ", "ಆಗಸ್ಟ್", "ಸೆಪ್ಟೆಂಬರ್", "ಅಕ್ಟೋಬರ್", "ನವೆಂಬರ್", "ಡಿಸೆಂಬರ್",
];
const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_KN = [
  "ಭಾನುವಾರ", "ಸೋಮವಾರ", "ಮಂಗಳವಾರ", "ಬುಧವಾರ", "ಗುರುವಾರ", "ಶುಕ್ರವಾರ", "ಶನಿವಾರ",
];

function knPeriod(hour24: number): string {
  if (hour24 < 6) return "ರಾತ್ರಿ";
  if (hour24 < 12) return "ಬೆಳಗ್ಗೆ";
  if (hour24 < 16) return "ಮಧ್ಯಾಹ್ನ";
  if (hour24 < 19) return "ಸಂಜೆ";
  return "ರಾತ್ರಿ";
}

export function formatIstDate(iso: string, lang: Lang): string {
  const p = istParts(new Date(iso));
  const months = lang === "kn" ? MONTHS_KN : MONTHS_EN;
  return `${p.day} ${months[p.month - 1]} ${p.year}`;
}

export function formatIstWeekday(iso: string, lang: Lang): string {
  const p = istParts(new Date(iso));
  const weekday = lang === "kn" ? WEEKDAYS_KN[p.dow] : WEEKDAYS_EN[p.dow];
  return `${weekday}, ${formatIstDate(iso, lang)}`;
}

export function formatIstTime(iso: string, lang: Lang): string {
  const p = istParts(new Date(iso));
  const hour12 = p.hour % 12 || 12;
  const minutes = pad2(p.minute);
  if (lang === "kn") return `${knPeriod(p.hour)} ${hour12}:${minutes}`;
  return `${hour12}:${minutes} ${p.hour >= 12 ? "pm" : "am"}`;
}

/** "Opens today at 8:00 am" / "Opens tomorrow at 8:00 am" / "Opens Monday at 8:00 am". */
export function formatNextOpen(nextIso: string, nowIso: string, lang: Lang): string {
  const next = istParts(new Date(nextIso));
  const now = istParts(new Date(nowIso));
  const dayDiff = Math.round(
    (Date.UTC(next.year, next.month - 1, next.day) - Date.UTC(now.year, now.month - 1, now.day)) /
      86400000,
  );
  const hour12 = next.hour % 12 || 12;
  const minutes = pad2(next.minute);

  if (lang === "kn") {
    const day = dayDiff === 0 ? "ಇಂದು" : dayDiff === 1 ? "ನಾಳೆ" : WEEKDAYS_KN[next.dow];
    return `${day} ${knPeriod(next.hour)} ${hour12}:${minutes} ಕ್ಕೆ ತೆರೆಯುತ್ತೇವೆ`;
  }

  const day = dayDiff === 0 ? "today" : dayDiff === 1 ? "tomorrow" : WEEKDAYS_EN[next.dow];
  return `Opens ${day} at ${hour12}:${minutes} ${next.hour >= 12 ? "pm" : "am"}`;
}

/** "9:00 pm" style short time for "Open now · until 9:00 pm". */
export function formatCloseTime(closeIso: string, lang: Lang): string {
  return formatIstTime(closeIso, lang);
}

/** 1st, 2nd, 3rd ... for the card count. */
export function countLabel(stamps: number, size: number, lang: Lang): string {
  return lang === "kn" ? `${size} ರಲ್ಲಿ ${stamps}` : `${stamps} of ${size}`;
}
