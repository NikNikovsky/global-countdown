import { getUserTimezone } from './timezones.js';
import { getSelectedCities } from './storage.js';

const CELEBRATION_DURATION_MINUTES = 10;
const CONFETTI_TRIGGER_SECONDS = 5;
const SEASON_START_MONTH = 11; // December (0-indexed)
const SEASON_START_DAY = 24;
const SEASON_END_MONTH = 0; // January
const SEASON_END_DAY = 15;

const formatterCache = new Map();
const newYearCache = new Map();

function getTimeFormatter(timezone) {
  let formatter = formatterCache.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    });
    formatterCache.set(timezone, formatter);
  }
  return formatter;
}

function getMinutesSinceMidnight(time) {
  return time.hour * 60 + time.minute;
}

// Returns wall-clock parts in the target timezone without relying on the browser's local Date
export function getTimeInTimezone(timezone, date = new Date()) {
  try {
    const parts = getTimeFormatter(timezone).formatToParts(date);
    const get = type => parseInt(parts.find(p => p.type === type).value, 10);
    return {
      year: get('year'),
      month: get('month') - 1, // 0-indexed
      day: get('day'),
      hour: get('hour'),
      minute: get('minute'),
      second: get('second')
    };
  } catch (e) {
    console.error('Error getting time in timezone:', e);
    return null;
  }
}

export function isCountdownSeasonActive() {
  const date = getTimeInTimezone(getUserTimezone());
  if (!date) return false;

  // Active from December 24 through January 15 (inclusive) in the user's timezone
  return (
    (date.month === SEASON_START_MONTH && date.day >= SEASON_START_DAY) ||
    (date.month === SEASON_END_MONTH && date.day <= SEASON_END_DAY)
  );
}

export function getNextNewYear(timezone) {
  const now = getTimeInTimezone(timezone);
  if (!now) return null;

  const isCelebratingThisYear =
    now.month === 0 && now.day === 1 && getMinutesSinceMidnight(now) <= CELEBRATION_DURATION_MINUTES;
  const targetYear = now.year + (isCelebratingThisYear ? 0 : 1);

  const cacheKey = `${timezone}:${targetYear}`;
  if (newYearCache.has(cacheKey)) return newYearCache.get(cacheKey);

  // Find the exact UTC moment when it's midnight on Jan 1 in the target timezone
  let result = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0));
  for (let i = -12; i <= 14; i++) {
    const testTime = new Date(Date.UTC(targetYear, 0, 1, -i, 0, 0));
    const testTimeInTz = getTimeInTimezone(timezone, testTime);
    if (testTimeInTz && (testTimeInTz.hour === 0 || testTimeInTz.hour === 24) &&
        testTimeInTz.month === 0 && testTimeInTz.day === 1 && testTimeInTz.year === targetYear) {
      result = testTime;
      break;
    }
  }

  newYearCache.set(cacheKey, result);
  return result;
}

export function formatCountdown(milliseconds) {
  if (milliseconds <= 0) {
    const secondsPast = Math.abs(milliseconds) / 1000;
    if (secondsPast / 60 <= CELEBRATION_DURATION_MINUTES) {
      return {
        display: '🎊 HAPPY NEW YEAR! 🎊',
        isCelebrating: true,
        justHitMidnight: secondsPast <= CONFETTI_TRIGGER_SECONDS
      };
    }
  }

  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  parts.push(`${(hours % 24).toString().padStart(2, '0')}h`);
  parts.push(`${(minutes % 60).toString().padStart(2, '0')}m`);
  parts.push(`${(seconds % 60).toString().padStart(2, '0')}s`);

  return { display: parts.join(' '), isCelebrating: false, justHitMidnight: false };
}

export function hasCelebrationEnded() {
  const userTime = getTimeInTimezone(getUserTimezone());
  if (!userTime) return false;

  // Once the New Year celebration window has passed in the user's timezone,
  // switch to the "see you next year" view for the rest of the season.
  return userTime.month === 0 && (
    userTime.day > 1 || (userTime.day === 1 && getMinutesSinceMidnight(userTime) > CELEBRATION_DURATION_MINUTES)
  );
}

export function getCitiesInRange(selectedCities = getSelectedCities()) {
  const citiesInRange = [];

  for (const city of selectedCities) {
    const cityTime = getTimeInTimezone(city.zone);
    if (!cityTime) continue;

    // Cities that are still on Dec 31 or within the Jan 1 celebration window
    if ((cityTime.month === 11 && cityTime.day === 31) ||
        (cityTime.month === 0 && cityTime.day === 1 && getMinutesSinceMidnight(cityTime) <= CELEBRATION_DURATION_MINUTES)) {
      citiesInRange.push(city);
    }
  }

  return citiesInRange;
}

export function getNextDec31() {
  const userTz = getUserTimezone();
  const now = getTimeInTimezone(userTz);
  if (!now) return null;

  const targetYear = now.month === 11 && now.day === 31 ? now.year + 1 : now.year;

  for (let i = -12; i <= 14; i++) {
    const testTime = new Date(Date.UTC(targetYear, 11, 31, -i, 0, 0));
    const testTimeInTz = getTimeInTimezone(userTz, testTime);
    if (testTimeInTz && testTimeInTz.hour === 0 && testTimeInTz.month === 11 &&
        testTimeInTz.day === 31 && testTimeInTz.year === targetYear) {
      return testTime;
    }
  }

  return new Date(Date.UTC(targetYear, 11, 31, 0, 0, 0));
}

// Narrow UTC window within which any timezone can hit NYE midnight (UTC+14 .. UTC-12)
export function isNewYearMidnightWindow(nowMs) {
  const utc = new Date(nowMs);
  const targetYear = utc.getUTCMonth() === 11 ? utc.getUTCFullYear() + 1 : utc.getUTCFullYear();
  const start = Date.UTC(targetYear - 1, 11, 30, 9, 0, 0);
  const end = Date.UTC(targetYear, 0, 1, 13, 0, 0);
  return nowMs >= start && nowMs < end;
}
