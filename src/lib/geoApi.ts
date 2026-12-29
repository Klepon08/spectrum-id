import type { GeoPoint, LiveWeatherData, TerrainSample } from '../types/spectrum';
import { DEFAULT_K_FACTOR, EARTH_RADIUS_KM } from './rfMath';

const DEFAULT_TIMEOUT_MS = 6000;
const DEFAULT_SAMPLE_COUNT = 36;
const MIN_SAMPLE_COUNT = 2;
const MAX_SAMPLE_COUNT = 100;

const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';
const ELEVATION_ENDPOINT = 'https://api.open-meteo.com/v1/elevation';
const WEATHER_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';

export type GeoApiMode = 'online' | 'offline';

export interface LocationSearchResult {
  id: string;
  name: string;
  admin1?: string;
  countryCode?: string;
  lat: number;
  lon: number;
  elevationM?: number;
  displayLabel: string;
}

export interface LocationSearchResponse {
  mode: GeoApiMode;
  results: LocationSearchResult[];
  message: string;
}

export interface ElevationProfileResponse {
  mode: GeoApiMode;
  profile: TerrainSample[];
  message: string;
}

export interface LiveWeatherResponse {
  mode: GeoApiMode;
  weather: LiveWeatherData | null;
  weatherCode: number | null;
  fallbackRainRateMmHr: number;
  message: string;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidGeoPoint(point: GeoPoint): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lon) &&
    point.lat >= -90 &&
    point.lat <= 90 &&
    point.lon >= -180 &&
    point.lon <= 180
  );
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Calculates great-circle geodesic distance between two coordinates (km).
 */
export function calculateHaversineKm(a: GeoPoint, b: GeoPoint): number {
  if (!isValidGeoPoint(a) || !isValidGeoPoint(b)) {
    return 0;
  }

  const dLat = toRadians(b.lat - a.lat);
  const dLon = toRadians(b.lon - a.lon);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  const c = 2 * Math.asin(Math.min(1, Math.sqrt(Math.max(0, h))));
  const distanceKm = EARTH_RADIUS_KM * c;

  return Number.isFinite(distanceKm) ? distanceKm : 0;
}

/**
 * Calculates initial forward bearing/azimuth from `from` to `to` in [0, 360) deg.
 */
export function calculateAzimuthDeg(from: GeoPoint, to: GeoPoint): number {
  if (!isValidGeoPoint(from) || !isValidGeoPoint(to)) {
    return 0;
  }

  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);
  const dLon = toRadians(to.lon - from.lon);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);

  if (Math.abs(x) < 1e-12 && Math.abs(y) < 1e-12) {
    return 0;
  }

  const deg = (toDegrees(Math.atan2(y, x)) + 360) % 360;
  return Number.isFinite(deg) ? deg : 0;
}

/**
 * Calculates antenna pointing elevation/tilt angle (degrees), accounting for
 * effective Earth curvature (k = 4/3). Returns 0 when distanceKm <= 0.
 */
export function calculateElevationAngleDeg(
  txTotalElevM: number,
  rxTotalElevM: number,
  distanceKm: number,
  kFactor = DEFAULT_K_FACTOR,
): number {
  if (
    !Number.isFinite(txTotalElevM) ||
    !Number.isFinite(rxTotalElevM) ||
    !Number.isFinite(distanceKm) ||
    distanceKm <= 0
  ) {
    return 0;
  }

  const safeK =
    Number.isFinite(kFactor) && kFactor > 0 ? kFactor : DEFAULT_K_FACTOR;
  const curvatureDropM =
    ((distanceKm * distanceKm) / (2 * safeK * EARTH_RADIUS_KM)) * 1000;
  const deltaHeightM = rxTotalElevM - txTotalElevM - curvatureDropM;
  const angleDeg = toDegrees(Math.atan2(deltaHeightM, distanceKm * 1000));

  return Number.isFinite(angleDeg) ? angleDeg : 0;
}

/**
 * Generates evenly spaced geodesic samples along the path from `tx` to `rx`
 * covering 0 km up to total distanceKm.
 */
export function interpolatePathPoints(
  tx: GeoPoint,
  rx: GeoPoint,
  sampleCount = DEFAULT_SAMPLE_COUNT,
): { distanceKm: number; lat: number; lon: number }[] {
  if (!isValidGeoPoint(tx) || !isValidGeoPoint(rx)) {
    return [];
  }

  const safeCount = Number.isFinite(sampleCount)
    ? Math.min(MAX_SAMPLE_COUNT, Math.max(MIN_SAMPLE_COUNT, Math.round(sampleCount)))
    : DEFAULT_SAMPLE_COUNT;

  const totalDistanceKm = calculateHaversineKm(tx, rx);
  if (totalDistanceKm <= 1e-9) {
    return [{ distanceKm: 0, lat: roundTo(tx.lat, 6), lon: roundTo(tx.lon, 6) }];
  }

  const angularDistance = totalDistanceKm / EARTH_RADIUS_KM;
  const sinAngular = Math.sin(angularDistance);
  const lat1 = toRadians(tx.lat);
  const lon1 = toRadians(tx.lon);
  const lat2 = toRadians(rx.lat);
  const lon2 = toRadians(rx.lon);

  const points: { distanceKm: number; lat: number; lon: number }[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const f = i / (safeCount - 1);
    const distanceKm = roundTo(totalDistanceKm * f, 4);

    if (sinAngular < 1e-9) {
      points.push({
        distanceKm,
        lat: roundTo(tx.lat + (rx.lat - tx.lat) * f, 6),
        lon: roundTo(tx.lon + (rx.lon - tx.lon) * f, 6),
      });
      continue;
    }

    const a = Math.sin((1 - f) * angularDistance) / sinAngular;
    const b = Math.sin(f * angularDistance) / sinAngular;
    const x = a * Math.cos(lat1) * Math.cos(lon1) + b * Math.cos(lat2) * Math.cos(lon2);
    const y = a * Math.cos(lat1) * Math.sin(lon1) + b * Math.cos(lat2) * Math.sin(lon2);
    const z = a * Math.sin(lat1) + b * Math.sin(lat2);

    const lat = toDegrees(Math.atan2(z, Math.sqrt(x * x + y * y)));
    const lon = toDegrees(Math.atan2(y, x));

    points.push({
      distanceKm,
      lat: roundTo(lat, 6),
      lon: roundTo(lon, 6),
    });
  }

  return points;
}

function buildFlatFallbackProfile(
  tx: GeoPoint,
  rx: GeoPoint,
  points: readonly { distanceKm: number; lat: number; lon: number }[],
): TerrainSample[] {
  const txElev =
    tx.elevationM !== undefined && Number.isFinite(tx.elevationM)
      ? tx.elevationM
      : 0;
  const rxElev =
    rx.elevationM !== undefined && Number.isFinite(rx.elevationM)
      ? rx.elevationM
      : txElev;

  if (points.length <= 1) {
    return points.map((pt) => ({
      ...pt,
      groundElevationM: roundTo(txElev, 1),
    }));
  }

  return points.map((pt, index) => {
    const ratio = index / (points.length - 1);
    return {
      ...pt,
      groundElevationM: roundTo(txElev + (rxElev - txElev) * ratio, 1),
    };
  });
}

async function fetchJsonWithTimeout(
  url: string,
  externalSignal?: AbortSignal,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<{ ok: true; data: unknown } | { ok: false; aborted: boolean; reason: string }> {
  if (externalSignal?.aborted) {
    return { ok: false, aborted: true, reason: 'Permintaan dibatalkan.' };
  }

  const controller = new AbortController();
  let timedOut = false;

  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const handleExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    externalSignal.addEventListener('abort', handleExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      return {
        ok: false,
        aborted: false,
        reason: `Server mengembalikan status HTTP ${response.status}.`,
      };
    }

    const data: unknown = await response.json();
    return { ok: true, data };
  } catch {
    if (externalSignal?.aborted && !timedOut) {
      return { ok: false, aborted: true, reason: 'Permintaan dibatalkan.' };
    }
    if (timedOut) {
      return {
        ok: false,
        aborted: false,
        reason: 'Koneksi timeout saat menghubungi layanan Open-Meteo.',
      };
    }
    return {
      ok: false,
      aborted: false,
      reason: 'Tidak dapat terhubung ke layanan Open-Meteo (mode offline).',
    };
  } finally {
    globalThis.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', handleExternalAbort);
    }
  }
}

function parseGeocodingResults(data: unknown): LocationSearchResult[] {
  if (!isRecord(data) || !Array.isArray(data.results)) {
    return [];
  }

  const parsed: LocationSearchResult[] = [];

  for (const item of data.results) {
    if (!isRecord(item)) {
      continue;
    }

    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const lat = item.latitude;
    const lon = item.longitude;
    if (!name || !isFiniteNumber(lat) || !isFiniteNumber(lon)) {
      continue;
    }

    const countryCode =
      typeof item.country_code === 'string'
        ? item.country_code.toUpperCase()
        : undefined;
    if (countryCode && countryCode !== 'ID') {
      continue;
    }

    const admin1 =
      typeof item.admin1 === 'string' && item.admin1.trim().length > 0
        ? item.admin1.trim()
        : undefined;
    const elevationM = isFiniteNumber(item.elevation)
      ? roundTo(item.elevation, 1)
      : undefined;
    const rawId = item.id;
    const id =
      typeof rawId === 'number' || typeof rawId === 'string'
        ? String(rawId)
        : `${lat.toFixed(4)}-${lon.toFixed(4)}`;

    parsed.push({
      id,
      name,
      admin1,
      countryCode,
      lat,
      lon,
      elevationM,
      displayLabel: admin1 ? `${name}, ${admin1}` : name,
    });
  }

  return parsed.slice(0, 6);
}

/**
 * Searches Indonesian locations via Open-Meteo Geocoding API without API key.
 * Returns empty results immediately if query length < 2.
 */
export async function searchIndonesiaLocations(
  query: string,
  signal?: AbortSignal,
): Promise<LocationSearchResponse> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return {
      mode: 'online',
      results: [],
      message: 'Masukkan minimal 2 karakter untuk mencari lokasi.',
    };
  }

  const params = new URLSearchParams({
    name: trimmed,
    count: '6',
    language: 'id',
    format: 'json',
    countryCode: 'ID',
  });

  const result = await fetchJsonWithTimeout(
    `${GEOCODING_ENDPOINT}?${params.toString()}`,
    signal,
  );

  if (!result.ok) {
    return {
      mode: 'offline',
      results: [],
      message: `${result.reason} Geser pin peta atau atur koordinat secara manual.`,
    };
  }

  const locations = parseGeocodingResults(result.data);
  return {
    mode: 'online',
    results: locations,
    message:
      locations.length > 0
        ? `Ditemukan ${locations.length} lokasi di Indonesia.`
        : `Tidak ada lokasi Indonesia yang cocok untuk "${trimmed}".`,
  };
}

/**
 * Fetches real ground elevation profile along the Tx to Rx path via Open-Meteo
 * Elevation API. Falls back gracefully to a flat profile when offline or failing.
 */
export async function fetchTerrainElevationProfile(
  tx: GeoPoint,
  rx: GeoPoint,
  sampleCount = DEFAULT_SAMPLE_COUNT,
  signal?: AbortSignal,
): Promise<ElevationProfileResponse> {
  const points = interpolatePathPoints(tx, rx, sampleCount);
  if (points.length === 0) {
    return {
      mode: 'offline',
      profile: [],
      message: 'Koordinat Tx atau Rx tidak valid.',
    };
  }

  const flatFallback = buildFlatFallbackProfile(tx, rx, points);

  const params = new URLSearchParams({
    latitude: points.map((pt) => pt.lat.toFixed(6)).join(','),
    longitude: points.map((pt) => pt.lon.toFixed(6)).join(','),
  });

  const result = await fetchJsonWithTimeout(
    `${ELEVATION_ENDPOINT}?${params.toString()}`,
    signal,
  );

  if (!result.ok) {
    return {
      mode: 'offline',
      profile: flatFallback,
      message: `${result.reason} Menggunakan mode elevasi datar manual.`,
    };
  }

  if (!isRecord(result.data) || !Array.isArray(result.data.elevation)) {
    return {
      mode: 'offline',
      profile: flatFallback,
      message:
        'Format data elevasi Open-Meteo tidak valid. Menggunakan mode elevasi datar manual.',
    };
  }

  const elevations = result.data.elevation;
  if (elevations.length !== points.length) {
    return {
      mode: 'offline',
      profile: flatFallback,
      message:
        'Jumlah sampel elevasi Open-Meteo tidak sesuai. Menggunakan mode elevasi datar manual.',
    };
  }

  const profile: TerrainSample[] = [];
  for (let index = 0; index < points.length; index += 1) {
    const rawElev = elevations[index];
    if (!isFiniteNumber(rawElev)) {
      return {
        mode: 'offline',
        profile: flatFallback,
        message:
          'Format data elevasi Open-Meteo tidak valid. Menggunakan mode elevasi datar manual.',
      };
    }
    profile.push({
      ...points[index],
      groundElevationM: roundTo(rawElev, 1),
    });
  }

  return {
    mode: 'online',
    profile,
    message: `Profil elevasi tanah berhasil dimuat (${profile.length} titik dari Open-Meteo).`,
  };
}

/**
 * Fetches live weather snapshot at the geodesic midpoint between Tx and Rx via
 * Open-Meteo Forecast API. Never throws when offline; returns null weather with
 * mode='offline' and manual fallback guidance.
 */
export async function fetchLiveMidpointWeather(
  tx: GeoPoint,
  rx: GeoPoint,
  signal?: AbortSignal,
): Promise<LiveWeatherResponse> {
  if (!isValidGeoPoint(tx) || !isValidGeoPoint(rx)) {
    return {
      mode: 'offline',
      weather: null,
      weatherCode: null,
      fallbackRainRateMmHr: 0,
      message: 'Koordinat Tx atau Rx tidak valid untuk memuat cuaca.',
    };
  }

  const path = interpolatePathPoints(tx, rx, 3);
  const midpoint = path[Math.floor(path.length / 2)] ?? {
    lat: (tx.lat + rx.lat) / 2,
    lon: (tx.lon + rx.lon) / 2,
  };

  const params = new URLSearchParams({
    latitude: midpoint.lat.toFixed(6),
    longitude: midpoint.lon.toFixed(6),
    current: 'rain,precipitation,temperature_2m,relative_humidity_2m,weather_code',
    timezone: 'auto',
  });

  const result = await fetchJsonWithTimeout(
    `${WEATHER_ENDPOINT}?${params.toString()}`,
    signal,
  );

  if (!result.ok) {
    return {
      mode: 'offline',
      weather: null,
      weatherCode: null,
      fallbackRainRateMmHr: 0,
      message: `${result.reason} Gunakan pilihan curah hujan manual (Cerah, Hujan Sedang, atau Hujan Deras Tropis).`,
    };
  }

  if (!isRecord(result.data) || !isRecord(result.data.current)) {
    return {
      mode: 'offline',
      weather: null,
      weatherCode: null,
      fallbackRainRateMmHr: 0,
      message:
        'Format data cuaca Open-Meteo tidak valid. Gunakan mode hujan manual.',
    };
  }

  const current = result.data.current;
  const rain = isFiniteNumber(current.rain) ? Math.max(0, current.rain) : 0;
  const precipitation = isFiniteNumber(current.precipitation)
    ? Math.max(0, current.precipitation)
    : 0;
  const temperatureC = isFiniteNumber(current.temperature_2m)
    ? roundTo(current.temperature_2m, 1)
    : 0;
  const relativeHumidityPct = isFiniteNumber(current.relative_humidity_2m)
    ? roundTo(Math.max(0, Math.min(100, current.relative_humidity_2m)), 0)
    : 0;
  const weatherCode = isFiniteNumber(current.weather_code)
    ? Math.round(current.weather_code)
    : null;
  const fetchedAt =
    typeof current.time === 'string' && current.time.length > 0
      ? current.time
      : new Date().toISOString();

  // Open-Meteo reports current precipitation/rain per interval (mm). Use the larger reading conservatively.
  const rainRateMmHr = roundTo(Math.max(rain, precipitation), 2);

  return {
    mode: 'online',
    weather: {
      fetchedAt,
      rainRateMmHr,
      precipitationMm: roundTo(precipitation, 2),
      temperatureC,
      relativeHumidityPct,
      source: 'open-meteo',
    },
    weatherCode,
    fallbackRainRateMmHr: rainRateMmHr,
    message: 'Data cuaca live titik tengah lintasan berhasil disinkronkan.',
  };
}
