import { getUserTimezone } from './timezones.js';
import { getSelectedCities } from './storage.js';

const CELEBRATION_DURATION_MINUTES = 10;
const CONFETTI_TRIGGER_SECONDS = 5;
const DATE_CHECK_CACHE_DURATION = 60000; // 1 minute
const SEASON_START_MONTH = 11; // December (0-indexed)
const SEASON_START_DAY = 24;
const SEASON_END_MONTH = 0; // January
const SEASON_END_DAY = 15;

let cachedSeasonActive = null;
let lastDateCheckTime = 0;
const formatterCache = new Map();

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
  return time.getHours() * 60 + time.getMinutes();
}

export function isCountdownSeasonActive() {
  const now = Date.now();
  const cacheExpired = now - lastDateCheckTime >= DATE_CHECK_CACHE_DURATION;

  if (cachedSeasonActive !== null && !cacheExpired) {
    return cachedSeasonActive;
  }

  const date = getTimeInTimezone(getUserTimezone());
  const month = date ? date.getMonth() : new Date().getMonth();
  const day = date ? date.getDate() : new Date().getDate();

  // Active from December 24 through January 15 (inclusive) in the user's timezone
  cachedSeasonActive =
    (month === SEASON_START_MONTH && day >= SEASON_START_DAY) ||
    (month === SEASON_END_MONTH && day <= SEASON_END_DAY);
  lastDateCheckTime = now;

  return cachedSeasonActive;
}

export function getTimeInTimezone(timezone, date = new Date()) {
  try {
    const parts = getTimeFormatter(timezone).formatToParts(date);
    const year = parseInt(parts.find(p => p.type === 'year').value);
    const month = parseInt(parts.find(p => p.type === 'month').value) - 1; // 0-indexed
    const day = parseInt(parts.find(p => p.type === 'day').value);
    const hour = parseInt(parts.find(p => p.type === 'hour').value);
    const minute = parseInt(parts.find(p => p.type === 'minute').value);
    const second = parseInt(parts.find(p => p.type === 'second').value);

    return new Date(year, month, day, hour, minute, second);
  } catch (e) {
    console.error('Error getting time in timezone:', e);
    return null;
  }
}

export function getNextNewYear(timezone) {
  const now = getTimeInTimezone(timezone);
  if (!now) return null;

  const year = now.getFullYear();
  const month = now.getMonth();
  const date = now.getDate();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  
  let newYearYear;
  if (month === 11 && date === 31) {
    newYearYear = year + 1;
  } else if (month === 0 && date === 1) {
    const totalMinutesSinceMidnight = hours * 60 + minutes;
    if (totalMinutesSinceMidnight <= CELEBRATION_DURATION_MINUTES) {
      newYearYear = year;
    } else {
      newYearYear = year + 1;
    }
  } else {
    newYearYear = year + 1;
  }
  
  // Find the exact UTC moment when it's midnight in the target timezone
  const formatter = getTimeFormatter(timezone);
  for (let i = -12; i <= 14; i++) {
    const testTime = new Date(Date.UTC(newYearYear, 0, 1, -i, 0, 0));
    const parts = formatter.formatToParts(testTime);
    const testYear = parseInt(parts.find(p => p.type === 'year').value);
    const testMonth = parseInt(parts.find(p => p.type === 'month').value) - 1;
    const testDay = parseInt(parts.find(p => p.type === 'day').value);
    const testHour = parseInt(parts.find(p => p.type === 'hour').value);

    if ((testHour === 0 || testHour === 24) && testMonth === 0 && testDay === 1 && testYear === newYearYear) {
      return testTime;
    }
  }
  
  return new Date(Date.UTC(newYearYear, 0, 1, 0, 0, 0));
}

export function formatCountdown(milliseconds, timezone) {
  if (milliseconds <= 0) {
    const secondsPast = Math.abs(milliseconds) / 1000;
    const minutesPast = secondsPast / 60;
    if (minutesPast <= CELEBRATION_DURATION_MINUTES) {
      return { display: '🎊 HAPPY NEW YEAR! 🎊', isCelebrating: true, justHitMidnight: secondsPast <= CONFETTI_TRIGGER_SECONDS };
    }
  }

  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  const displayHours = hours % 24;
  const displayMinutes = minutes % 60;
  const displaySeconds = seconds % 60;

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  parts.push(`${displayHours.toString().padStart(2, '0')}h`);
  parts.push(`${displayMinutes.toString().padStart(2, '0')}m`);
  parts.push(`${displaySeconds.toString().padStart(2, '0')}s`);

  return { display: parts.join(' '), isCelebrating: false, justHitMidnight: false };
}

export function hasCelebrationEnded() {
  const userTime = getTimeInTimezone(getUserTimezone());
  if (!userTime) return false;

  const month = userTime.getMonth();
  const day = userTime.getDate();

  // Once the New Year celebration window has passed in the user's timezone,
  // switch to the "see you next year" view for the rest of the season.
  return month === 0 && (day > 1 || (day === 1 && getMinutesSinceMidnight(userTime) > CELEBRATION_DURATION_MINUTES));
}

export function getCitiesInRange() {
  const selectedCities = getSelectedCities();
  const citiesInRange = [];

  for (const city of selectedCities) {
    const cityTime = getTimeInTimezone(city.zone);
    if (!cityTime) continue;

    const month = cityTime.getMonth();
    const day = cityTime.getDate();

    // Cities that are still on Dec 31 or within the Jan 1 celebration window
    if ((month === 11 && day === 31) || (month === 0 && day === 1 && getMinutesSinceMidnight(cityTime) <= CELEBRATION_DURATION_MINUTES)) {
      citiesInRange.push(city);
    }
  }

  return citiesInRange;
}

export function getNextDec31() {
  const userTz = getUserTimezone();
  const now = getTimeInTimezone(userTz);
  if (!now) return null;

  const targetYear = now.getMonth() === 11 && now.getDate() === 31 ? now.getFullYear() + 1 : now.getFullYear();

  for (let i = -12; i <= 14; i++) {
    const testTime = new Date(Date.UTC(targetYear, 11, 31, -i, 0, 0));
    const testTimeInTz = getTimeInTimezone(userTz, testTime);
    if (testTimeInTz && testTimeInTz.getHours() === 0 && testTimeInTz.getMonth() === 11 &&
        testTimeInTz.getDate() === 31 && testTimeInTz.getFullYear() === targetYear) {
      return testTime;
    }
  }

  return new Date(Date.UTC(targetYear, 11, 31, 0, 0, 0));
}
