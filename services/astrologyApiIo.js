/**
 * Astrology API (api.astrology-api.io) – Data Positions
 * Docs: https://api.astrology-api.io/rapidoc#post-/api/v3/data/positions
 * Auth: X-Api-Key header
 * Flow: birthPlace → geo (lat/lng/tz) → POST /api/v3/data/positions → map to UI format
 */

const POSITIONS_URL = 'https://api.astrology-api.io/api/v3/data/positions';
const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';

// Country code → IANA timezone (fallback khi geocode không trả timezone)
const COUNTRY_TIMEZONE = {
  VN: 'Asia/Ho_Chi_Minh',
  TH: 'Asia/Bangkok',
  US: 'America/New_York',
  GB: 'Europe/London',
  IN: 'Asia/Kolkata',
  JP: 'Asia/Tokyo',
  CN: 'Asia/Shanghai',
  KR: 'Asia/Seoul',
  AU: 'Australia/Sydney',
  FR: 'Europe/Paris',
  DE: 'Europe/Berlin',
};

// Tên cung tiếng Anh (đầy đủ) → tiếng Việt (Western)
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

// Viết tắt 3 chữ (API thường trả Lib, Vir, Cap, Can, Gem...) → tiếng Việt
const SIGN_ABBR_TO_VI = {
  Ari: 'Bạch Dương',
  Tau: 'Kim Ngưu',
  Gem: 'Song Tử',
  Can: 'Cự Giải',
  Leo: 'Sư Tử',
  Vir: 'Xử Nữ',
  Lib: 'Thiên Bình',
  Sco: 'Bọ Cạp',
  Sag: 'Nhân Mã',
  Cap: 'Ma Kết',
  Aqu: 'Bảo Bình',
  Pis: 'Song Ngư',
};

const PLANET_KEY_MAP = {
  Sun: 'sun',
  Moon: 'moon',
  Ascendant: 'rising',
  Mercury: 'mercury',
  Venus: 'venus',
  Mars: 'mars',
  Jupiter: 'jupiter',
  Saturn: 'saturn',
};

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

function parseBirthTime(birthTime) {
  if (!birthTime || typeof birthTime !== 'string') return { hours: 12, minutes: 0 };
  const parts = birthTime.trim().split(':').map((p) => parseInt(p, 10));
  const hours = Number.isNaN(parts[0]) ? 12 : Math.max(0, Math.min(23, parts[0]));
  const minutes = Number.isNaN(parts[1]) ? 0 : Math.max(0, Math.min(59, parts[1]));
  return { hours, minutes };
}

/** Build ISO datetime từ birthDate (DD/MM/YYYY) và birthTime (HH:MM) */
function buildDatetime(birthDate, birthTime) {
  const d = parseBirthDate(birthDate);
  const t = parseBirthTime(birthTime);
  if (!d) return null;
  const month = String(d.month).padStart(2, '0');
  const day = String(d.date).padStart(2, '0');
  const h = String(t.hours).padStart(2, '0');
  const m = String(t.minutes).padStart(2, '0');
  return `${d.year}-${month}-${day}T${h}:${m}:00`;
}

/**
 * Geocode: location string → { latitude, longitude, timezone, city, country_code }
 * Dùng Open-Meteo Geocoding (free, không cần key)
 */
async function fetchGeo(location) {
  const defaultGeo = {
    latitude: 21.0285,
    longitude: 105.8542,
    timezone: 'Asia/Ho_Chi_Minh',
    city: 'Hanoi',
    country_code: 'VN',
  };
  if (!location || !location.trim()) {
    return defaultGeo;
  }
  const name = encodeURIComponent(location.trim());
  const res = await fetch(`${GEO_URL}?name=${name}&count=1&language=en`);
  if (!res.ok) {
    return defaultGeo;
  }
  const data = await res.json();
  const first = data?.results?.[0];
  if (!first) {
    return defaultGeo;
  }
  const lat = first.latitude != null ? Number(first.latitude) : 21.0285;
  const lng = first.longitude != null ? Number(first.longitude) : 105.8542;
  const tz = first.timezone || COUNTRY_TIMEZONE[first.country_code] || 'Asia/Ho_Chi_Minh';
  const city = first.name || location.trim().split(',')[0] || 'Hanoi';
  const country_code = (first.country_code || 'VN').toUpperCase();
  return { latitude: lat, longitude: lng, timezone: tz, city, country_code };
}

/**
 * Gọi POST /api/v3/data/positions
 * Body theo docs: subject { name, birth_data: { year, month, day, hour, minute, second, city, country_code } }, options
 * Header: X-Api-Key
 */
async function fetchPositions(apiKey, { name, birthData, city, country_code }) {
  const key = (typeof apiKey === 'string' ? apiKey.trim() : '').replace(/^["']|["']$/g, '');
  if (!key) {
    throw new Error('ASTROLOGY_API_KEY is missing. Add it to .env and restart the server.');
  }

  const body = {
    subject: {
      name: name || 'Person',
      birth_data: {
        year: birthData.year,
        month: birthData.month,
        day: birthData.day,
        hour: birthData.hour,
        minute: birthData.minute,
        second: birthData.second ?? 0,
        city: city || 'Hanoi',
        country_code: (country_code || 'VN').toUpperCase(),
      },
    },
    options: {
      house_system: 'P',
      language: 'en',
      tradition: 'universal',
      detail_level: 'standard',
      zodiac_type: 'Tropic',
      active_points: ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'],
      precision: 2,
    },
  };

  const res = await fetch(POSITIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': key,
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Astrology API positions failed: ${res.status} ${text}`);
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Astrology API: invalid JSON response');
  }
  console.log('[Astrology API] Response:', JSON.stringify(data, null, 2));
  return data;
}

/**
 * Map response từ api.astrology-api.io sang { sun, moon, rising, mercury, venus, mars, jupiter, saturn } (tiếng Việt)
 * Hỗ trợ nhiều dạng response: .planets[], .positions[], .data.planets[], hoặc object với key là tên hành tinh
 */
function mapPositionsToVietnamese(apiResponse) {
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

  const normalizeSign = (sign) => {
    if (sign == null || sign === '') return '—';
    const s = String(sign).trim();
    if (!s) return '—';
    const keyAbbr = s.length <= 4 ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;
    const keyFull = s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
    return SIGN_ABBR_TO_VI[keyAbbr] || SIGN_ABBR_TO_VI[s] || SIGN_EN_TO_VI[s] || SIGN_EN_TO_VI[keyFull] || s;
  };

  const setFrom = (planetName, signValue) => {
    const key = PLANET_KEY_MAP[planetName];
    if (key && result.hasOwnProperty(key)) {
      result[key] = normalizeSign(signValue);
    }
  };

  // Dạng: { planets: [ { name: "Sun", sign: "Aries" }, ... ] }
  const planets = apiResponse?.planets || apiResponse?.data?.planets || apiResponse?.positions || apiResponse?.data?.positions;
  if (Array.isArray(planets)) {
    for (const p of planets) {
      const name = p.name || p.planet || p.body;
      const sign = p.sign || p.zodiac_sign?.name || p.zodiac_sign?.en || p.sign_name;
      if (name) setFrom(name, sign);
    }
  }

  // Dạng: { Sun: { sign: "Aries" }, Moon: { sign: "Taurus" }, Ascendant: ..., ... }
  const byName = apiResponse?.data || apiResponse;
  if (byName && typeof byName === 'object' && !Array.isArray(byName)) {
    for (const [name, obj] of Object.entries(byName)) {
      if (obj && typeof obj === 'object') {
        const sign = obj.sign || obj.zodiac_sign || obj.sign_name;
        if (sign != null) setFrom(name, typeof sign === 'string' ? sign : sign?.name || sign?.en);
      }
    }
  }

  return result;
}

/**
 * Lấy vị trí hành tinh cho một người từ Web UI (name, birthDate, birthTime, birthPlace)
 */
async function getPlanetsForPerson(apiKey, person) {
  const d = parseBirthDate(person.birthDate);
  const t = parseBirthTime(person.birthTime);
  if (!d) {
    return mapPositionsToVietnamese({});
  }
  const geo = await fetchGeo(person.birthPlace || '');
  const birthData = {
    year: d.year,
    month: d.month,
    day: d.date,
    hour: t.hours,
    minute: t.minutes,
    second: t.seconds ?? 0,
  };
  const apiResponse = await fetchPositions(apiKey, {
    name: person.name || 'Person',
    birthData,
    city: geo.city,
    country_code: geo.country_code,
  });
  return mapPositionsToVietnamese(apiResponse);
}

module.exports = {
  buildDatetime,
  fetchGeo,
  fetchPositions,
  mapPositionsToVietnamese,
  getPlanetsForPerson,
  SIGN_EN_TO_VI,
  PLANET_KEY_MAP,
};
