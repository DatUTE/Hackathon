/**
 * Free Astrology API (freeastrologyapi.com) – Western astrology
 * - geo-details: location → latitude, longitude, timezone_offset
 * - western/planets: birth data + geo → planet positions (Sun, Moon, Ascendant, etc.)
 */

const GEO_URL = 'https://json.freeastrologyapi.com/geo-details';
const WESTERN_PLANETS_URL = 'https://json.freeastrologyapi.com/western/planets';

// Western sign name (en) → Vietnamese
const SIGN_EN_TO_VI = {
  Aries: 'Bạch Dương',
  Taurus: 'Kim Ngưu',
  Gemini: 'Song Tử',
  Cancer: 'Cự Giải',
  Leo: 'Sư Tử',
  Virgo: 'Xử Nữ',
  Libra: 'Thiên Bình',
  Scorpio: 'Bọ Cạp',
  Sagittarius: 'Nhân Mã',
  Capricorn: 'Ma Kết',
  Aquarius: 'Bảo Bình',
  Pisces: 'Song Ngư',
};

const PLANET_EN_MAP = {
  Sun: 'sun',
  Moon: 'moon',
  Ascendant: 'rising',
  Mercury: 'mercury',
  Venus: 'venus',
  Mars: 'mars',
  Jupiter: 'jupiter',
  Saturn: 'saturn',
};

/**
 * Parse Web UI birthDate (DD/MM/YYYY or YYYY-MM-DD) → { year, month, date }.
 */
function parseBirthDate(birthDate) {
  if (!birthDate || typeof birthDate !== 'string') return null;
  const s = birthDate.trim().replace(/-/g, '/');
  const parts = s.split('/').map((p) => parseInt(p, 10)).filter((n) => !Number.isNaN(n));
  if (parts.length !== 3) return null;
  let year, month, date;
  if (parts[0] >= 1000) {
    year = parts[0];
    month = parts[1];
    date = parts[2];
  } else {
    date = parts[0];
    month = parts[1];
    year = parts[2];
  }
  if (month < 1 || month > 12 || date < 1 || date > 31) return null;
  return { year, month, date };
}

/**
 * Parse Web UI birthTime (HH:MM) → { hours, minutes, seconds }.
 */
function parseBirthTime(birthTime) {
  if (!birthTime || typeof birthTime !== 'string') return { hours: 12, minutes: 0, seconds: 0 };
  const parts = birthTime.trim().split(':').map((p) => parseInt(p, 10));
  const hours = Number.isNaN(parts[0]) ? 12 : Math.max(0, Math.min(23, parts[0]));
  const minutes = Number.isNaN(parts[1]) ? 0 : Math.max(0, Math.min(59, parts[1]));
  const seconds = Number.isNaN(parts[2]) ? 0 : Math.max(0, Math.min(59, parts[2]));
  return { hours, minutes, seconds };
}

function ensureApiKey(apiKey) {
  let key = typeof apiKey === 'string' ? apiKey.trim() : '';
  key = key.replace(/^["']|["']$/g, '').trim(); // bỏ dấu ngoặc kép thừa từ .env
  if (!key) {
    throw new Error(
      'FREE_ASTROLOGY_API_KEY is missing or empty. Add it to your .env file (e.g. FREE_ASTROLOGY_API_KEY=your_key_here), no quotes, then restart the server.'
    );
  }
  return key;
}

/**
 * Call geo-details: location (English preferred) → { latitude, longitude, timezone_offset }.
 * @param {string} apiKey
 * @param {string} location - e.g. "Ho Chi Minh City" or "Hà Nội"
 */
async function fetchGeoDetails(apiKey, location) {
  if (!location || !location.trim()) {
    return { latitude: 0, longitude: 0, timezone_offset: 7 };
  }
  const key = ensureApiKey(apiKey);
  const res = await fetch(GEO_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': key },
    body: JSON.stringify({ location: location.trim() }),
  });
  if (!res.ok) {
    console.warn('[FreeAstrology] geo-details failed:', res.status, await res.text());
    return { latitude: 0, longitude: 0, timezone_offset: 7 };
  }
  const data = await res.json();
  const first = Array.isArray(data) ? data[0] : data;
  const lat = first?.latitude != null ? Number(first.latitude) : 0;
  const lng = first?.longitude != null ? Number(first.longitude) : 0;
  const tz = first?.timezone_offset != null ? Number(first.timezone_offset) : 7;
  return { latitude: lat, longitude: lng, timezone_offset: tz };
}

/**
 * Call western/planets with full birth + geo.
 * Body: year, month, date, hours, minutes, seconds, latitude, longitude, timezone, config?
 */
async function fetchWesternPlanets(apiKey, payload) {
  const key = ensureApiKey(apiKey);
  const res = await fetch(WESTERN_PLANETS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': key },
    body: JSON.stringify({
      year: payload.year,
      month: payload.month,
      date: payload.date,
      hours: payload.hours,
      minutes: payload.minutes,
      seconds: payload.seconds ?? 0,
      latitude: payload.latitude,
      longitude: payload.longitude,
      timezone: payload.timezone,
      config: payload.config || { observation_point: 'topocentric', ayanamsha: 'tropical', language: 'en' },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Free Astrology western/planets failed: ${res.status} ${text}`);
  }
  const data = await res.json();
  const output = data?.output || data;
  if (!Array.isArray(output)) throw new Error('Free Astrology API: missing output array');
  return output;
}

/**
 * Map API output array to UI format: { sun, moon, rising, mercury, venus, mars, jupiter, saturn } (Vietnamese).
 */
function mapPlanetsOutputToVietnamese(output) {
  const result = {
    sun: '—',
    moon: '—',
    rising: '—',
    mercury: '—',
    venus: '—',
    mars: '—',
    jupiter: '—',
    saturn: '—',
  };
  for (const item of output) {
    const planetEn = item?.planet?.en || item?.planet;
    const key = typeof planetEn === 'string' ? PLANET_EN_MAP[planetEn] : null;
    const signObj = item?.zodiac_sign?.name || item?.zodiac_sign;
    const signEn = (signObj && (signObj.en || signObj.name)) || signObj;
    const signVi = typeof signEn === 'string' ? (SIGN_EN_TO_VI[signEn] || signEn) : '—';
    if (key && result.hasOwnProperty(key)) result[key] = signVi;
  }
  return result;
}

/**
 * Get planet positions for one person from Web UI payload.
 * @param {string} apiKey
 * @param {{ name: string, birthDate: string, birthTime: string, birthPlace: string }} person
 * @returns {{ sun, moon, rising, mercury, venus, mars, jupiter, saturn }} Vietnamese names
 */
async function getPlanetsForPerson(apiKey, person) {
  const parsedDate = parseBirthDate(person.birthDate);
  const parsedTime = parseBirthTime(person.birthTime);
  if (!parsedDate) {
    return mapPlanetsOutputToVietnamese([]);
  }
  const geo = await fetchGeoDetails(apiKey, person.birthPlace || '');
  const tz = geo.timezone_offset != null ? geo.timezone_offset : 7;
  const payload = {
    year: parsedDate.year,
    month: parsedDate.month,
    date: parsedDate.date,
    hours: parsedTime.hours,
    minutes: parsedTime.minutes,
    seconds: parsedTime.seconds,
    latitude: geo.latitude,
    longitude: geo.longitude,
    timezone: tz,
  };
  const output = await fetchWesternPlanets(apiKey, payload);
  return mapPlanetsOutputToVietnamese(output);
}

module.exports = {
  parseBirthDate,
  parseBirthTime,
  fetchGeoDetails,
  fetchWesternPlanets,
  mapPlanetsOutputToVietnamese,
  getPlanetsForPerson,
  SIGN_EN_TO_VI,
  PLANET_EN_MAP,
};
