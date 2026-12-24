import { availableTimezones, getUserTimezone, getFriendlyTimezoneName } from './timezones.js';

export const MAX_CITIES = 20;
const MAX_FIELD_LENGTH = 64;

export function isValidTimezone(zone) {
  if (typeof zone !== 'string' || zone.length === 0 || zone.length > MAX_FIELD_LENGTH) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export function sanitizeCity(city) {
  if (!city || typeof city !== 'object' || Array.isArray(city)) return null;
  const { name, zone } = city;
  if (!isValidTimezone(zone)) return null;

  // Use the canonical name from our city list for known timezones
  const known = availableTimezones.find(tz => tz.zone === zone);
  if (known) return { name: known.name, zone: known.zone };

  const safeName = typeof name === 'string'
    ? name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_FIELD_LENGTH)
    : '';
  return { name: safeName || getFriendlyTimezoneName(zone), zone };
}

export function sanitizeCities(input) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const result = [];

  for (const entry of input) {
    const city = sanitizeCity(entry);
    if (!city) continue;
    const key = `${city.name}::${city.zone}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(city);
    if (result.length >= MAX_CITIES) break;
  }

  return result;
}

// Get user's selected cities from localStorage
export function getSelectedCities() {
  try {
    const stored = localStorage.getItem('selectedCities');
    if (stored) {
      const parsed = JSON.parse(stored);
      // Migrate old format (array of timezone strings) to new format (array of city objects)
      const candidates = Array.isArray(parsed) && typeof parsed[0] === 'string'
        ? parsed.map(zone => ({ name: getFriendlyTimezoneName(zone), zone }))
        : parsed;
      const valid = sanitizeCities(candidates);
      if (valid.length > 0 || (Array.isArray(parsed) && parsed.length === 0)) {
        if (JSON.stringify(valid) !== stored) {
          saveSelectedCities(valid);
        }
        return valid;
      }
      console.warn('Invalid selectedCities in localStorage; ignoring.');
    }
  } catch (e) {
    console.error('Error reading localStorage:', e);
  }

  // Default: user timezone + 2 others (New York and Tokyo)
  const userTz = getUserTimezone();
  const userCity = availableTimezones.find(tz => tz.zone === userTz) ||
    { name: getFriendlyTimezoneName(userTz), zone: userTz };
  const defaults = [userCity];

  // Add New York if not user's timezone
  if (userTz !== 'America/New_York') {
    const nyCity = availableTimezones.find(tz => tz.zone === 'America/New_York');
    if (nyCity) defaults.push(nyCity);
  }

  // Add Tokyo if not user's timezone
  if (userTz !== 'Asia/Tokyo') {
    const tokyoCity = availableTimezones.find(tz => tz.zone === 'Asia/Tokyo');
    if (tokyoCity) defaults.push(tokyoCity);
  }

  // If user is in both NY and Tokyo (impossible but safe), add London
  if (defaults.length === 1) {
    const londonCity = availableTimezones.find(tz => tz.zone === 'Europe/London');
    if (londonCity) defaults.push(londonCity);
  }

  return defaults;
}

// Save selected cities to localStorage
export function saveSelectedCities(cities) {
  try {
    localStorage.setItem('selectedCities', JSON.stringify(sanitizeCities(cities)));
  } catch (e) {
    console.warn('Could not save selected cities:', e);
  }
}
