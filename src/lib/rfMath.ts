import { SPECTRUM_BANDS } from '../data/spectrumBands';
import type {
  EirpComplianceResult,
  FrequencySubRange,
  FsplCurvePoint,
  GeoPoint,
  LicenseType,
  LinkBudgetInput,
  LinkBudgetResult,
  LinkQualityStatus,
  ManualObstacle,
  RfCalculationResult,
  ServiceCategory,
  SpectrumBand,
  TerrainSample,
  TowerOptimizationResult,
} from '../types/spectrum';

/** Speed of light in vacuum (m/s). */
export const SPEED_OF_LIGHT_MPS = 299_792_458;

/** Constant offset for FSPL formula with distance in km and frequency in MHz. */
export const FSPL_CONSTANT_DB = 32.44;

/** Mean Earth radius used for geodesic and effective Earth-bulge calculations (km). */
export const EARTH_RADIUS_KM = 6371;

/** Standard atmospheric refraction k-factor for terrestrial RF link planning. */
export const DEFAULT_K_FACTOR = 4 / 3;

/** Default receiver noise figure (dB) when not provided in LinkBudgetInput. */
export const DEFAULT_NOISE_FIGURE_DB = 5;

const MIN_FRESNEL_CLEARANCE_TARGET_PCT = 60;
const MAX_OPTIMIZED_TOWER_HEIGHT_M = 250;

/**
 * ITU-R P.838-3 anchor coefficients (mean polarization approximation) for
 * specific rain attenuation gamma_R = k * R^alpha (dB/km).
 */
const RAIN_COEFF_ANCHORS: readonly {
  freqGHz: number;
  k: number;
  alpha: number;
}[] = [
  { freqGHz: 1, k: 0.0000387, alpha: 0.912 },
  { freqGHz: 2, k: 0.000154, alpha: 0.963 },
  { freqGHz: 4, k: 0.00065, alpha: 1.121 },
  { freqGHz: 6, k: 0.00175, alpha: 1.308 },
  { freqGHz: 7, k: 0.00301, alpha: 1.332 },
  { freqGHz: 8, k: 0.00454, alpha: 1.327 },
  { freqGHz: 10, k: 0.0101, alpha: 1.276 },
  { freqGHz: 12, k: 0.0188, alpha: 1.217 },
  { freqGHz: 15, k: 0.0367, alpha: 1.154 },
  { freqGHz: 20, k: 0.0751, alpha: 1.099 },
  { freqGHz: 25, k: 0.124, alpha: 1.061 },
  { freqGHz: 30, k: 0.187, alpha: 1.021 },
  { freqGHz: 40, k: 0.35, alpha: 0.939 },
];

const FREQUENCY_QUERY_REGEX = /^(\d+(?:[.,]\d+)?)\s*(ghz|mhz|khz|hz)?$/i;

const UNIT_TO_MHZ_FACTOR: Record<string, number> = {
  hz: 1e-6,
  khz: 1e-3,
  mhz: 1,
  ghz: 1e3,
};

const CURVE_ANCHOR_DISTANCES_KM = [
  0.1, 0.25, 0.5, 1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 35, 40, 45, 50,
] as const;

const mhzFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const ghzFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 4,
});

const distanceFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

const fsplFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const wavelengthMeterFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 4,
});

const wavelengthCmFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function hasExactBand3gppToken(band: SpectrumBand, needle: string): boolean {
  if (!band.band3gpp) {
    return false;
  }
  const tokens = band.band3gpp
    .toLowerCase()
    .split(/[\s/,]+/)
    .filter(Boolean);
  return tokens.includes(needle);
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function isFrequencyInRange(freqMHz: number, range: FrequencySubRange): boolean {
  return freqMHz >= range.minMHz && freqMHz <= range.maxMHz;
}

function getRelativeRangeLabel(freqMHz: number): string {
  if (!Number.isFinite(freqMHz) || freqMHz <= 0) {
    return 'Tidak valid';
  }
  if (freqMHz < 300) {
    return 'Sangat jauh (VHF, penetrasi tinggi)';
  }
  if (freqMHz < 1000) {
    return 'Jauh (Sub-1 GHz, penetrasi indoor kuat)';
  }
  if (freqMHz < 3000) {
    return 'Menengah (Mid-band UHF, seimbang)';
  }
  if (freqMHz < 10000) {
    return 'Pendek–Menengah (SHF, butuh margin lebih)';
  }
  return 'Pendek / LOS terarah (SHF tinggi / mmWave)';
}

/**
 * Parses a numeric frequency query into MHz.
 * Supports Indonesian decimal commas, whitespace, and optional Hz/kHz/MHz/GHz units.
 * Defaults to MHz when no unit is provided. Returns null for text queries or invalid values.
 */
export function parseFrequencyInput(query: string): number | null {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const match = FREQUENCY_QUERY_REGEX.exec(trimmed);
  if (!match) {
    return null;
  }

  const rawNumber = match[1].replace(',', '.');
  const numericValue = Number(rawNumber);
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return null;
  }

  const unitKey = (match[2] ?? 'mhz').toLowerCase();
  const factor = UNIT_TO_MHZ_FACTOR[unitKey];
  if (factor === undefined) {
    return null;
  }

  const freqMHz = Number((numericValue * factor).toPrecision(12));
  return Number.isFinite(freqMHz) && freqMHz > 0 ? freqMHz : null;
}

/**
 * Filters spectrum bands by category, licensing scheme, and either a numeric
 * frequency match (in MHz) or a case-insensitive text search across band metadata.
 */
export function findMatchingBands(
  bands: readonly SpectrumBand[],
  query: string,
  categoryFilter: ServiceCategory | 'all',
  licenseFilter: LicenseType | 'all',
): SpectrumBand[] {
  const filteredByFacet = bands.filter((band) => {
    const matchesCategory =
      categoryFilter === 'all' || band.category === categoryFilter;
    const matchesLicense =
      licenseFilter === 'all' || band.licenseType === licenseFilter;
    return matchesCategory && matchesLicense;
  });

  const trimmedQuery = query.trim();
  if (trimmedQuery.length === 0) {
    return filteredByFacet;
  }

  const parsedFreqMHz = parseFrequencyInput(trimmedQuery);
  if (parsedFreqMHz !== null) {
    return filteredByFacet.filter((band) => {
      if (isFrequencyInRange(parsedFreqMHz, band)) {
        return true;
      }
      if (band.uplink && isFrequencyInRange(parsedFreqMHz, band.uplink)) {
        return true;
      }
      if (band.downlink && isFrequencyInRange(parsedFreqMHz, band.downlink)) {
        return true;
      }
      return false;
    });
  }

  const needle = trimmedQuery.toLowerCase();
  const directMatches = filteredByFacet
    .filter((band) => {
      const primaryFields = [
        band.id,
        band.name,
        band.shortLabel,
        band.band3gpp ?? '',
      ];
      return primaryFields.some((field) =>
        field.toLowerCase().includes(needle),
      );
    })
    .sort((a, b) => {
      const aExact = hasExactBand3gppToken(a, needle) ? 0 : 1;
      const bExact = hasExactBand3gppToken(b, needle) ? 0 : 1;
      return aExact - bExact;
    });

  if (directMatches.length > 0) {
    return directMatches;
  }

  return filteredByFacet.filter((band) => {
    const secondaryFields = [band.indonesiaContext, ...band.typicalUses];
    return secondaryFields.some((field) =>
      field.toLowerCase().includes(needle),
    );
  });
}

/**
 * Calculates free-space wavelength in meters (lambda = c / f).
 * Returns 0 for non-positive or invalid frequencies.
 */
export function calculateWavelengthMeters(freqMHz: number): number {
  if (!Number.isFinite(freqMHz) || freqMHz <= 0) {
    return 0;
  }
  const freqHz = freqMHz * 1_000_000;
  const wavelength = SPEED_OF_LIGHT_MPS / freqHz;
  return Number.isFinite(wavelength) ? wavelength : 0;
}

/**
 * Calculates Free-Space Path Loss in dB:
 * FSPL(dB) = 20 * log10(d_km) + 20 * log10(f_MHz) + 32.44.
 * Returns 0 safely if frequency or distance is non-positive or invalid.
 */
export function calculateFsplDb(freqMHz: number, distanceKm: number): number {
  if (
    !Number.isFinite(freqMHz) ||
    freqMHz <= 0 ||
    !Number.isFinite(distanceKm) ||
    distanceKm <= 0
  ) {
    return 0;
  }

  const fspl = 20 * Math.log10(distanceKm) + 20 * Math.log10(freqMHz) + FSPL_CONSTANT_DB;
  return Number.isFinite(fspl) ? fspl : 0;
}

/**
 * Computes complete basic RF propagation metrics for a given frequency and distance.
 */
export function calculateRfParameters(
  freqMHz: number,
  distanceKm: number,
): RfCalculationResult {
  const safeFreqMHz = Number.isFinite(freqMHz) && freqMHz > 0 ? freqMHz : 0;
  const safeDistanceKm =
    Number.isFinite(distanceKm) && distanceKm > 0 ? distanceKm : 0;

  const wavelengthMeters = calculateWavelengthMeters(safeFreqMHz);

  return {
    frequencyMHz: safeFreqMHz,
    distanceKm: safeDistanceKm,
    wavelengthMeters,
    wavelengthCm: wavelengthMeters * 100,
    fsplDb: calculateFsplDb(safeFreqMHz, safeDistanceKm),
    relativeRangeLabel: getRelativeRangeLabel(safeFreqMHz),
  };
}

/**
 * Generates ordered distance-vs-FSPL points (0.1 km up to maxDistanceKm) for Recharts.
 */
export function generateFsplCurve(
  freqMHz: number,
  maxDistanceKm = 50,
): FsplCurvePoint[] {
  if (
    !Number.isFinite(freqMHz) ||
    freqMHz <= 0 ||
    !Number.isFinite(maxDistanceKm) ||
    maxDistanceKm <= 0
  ) {
    return [];
  }

  const normalizedMax = roundTo(maxDistanceKm, 2);
  if (normalizedMax <= 0.1) {
    return [
      {
        distanceKm: normalizedMax,
        fsplDb: roundTo(calculateFsplDb(freqMHz, normalizedMax), 2),
      },
    ];
  }

  const distances: number[] = [];
  for (const anchor of CURVE_ANCHOR_DISTANCES_KM) {
    if (anchor <= normalizedMax) {
      distances.push(anchor);
    }
  }

  if (normalizedMax > 50) {
    const extraSteps = 8;
    const stepSize = (normalizedMax - 50) / extraSteps;
    for (let i = 1; i <= extraSteps; i += 1) {
      distances.push(roundTo(50 + stepSize * i, 2));
    }
  }

  const lastDistance = distances[distances.length - 1];
  if (lastDistance === undefined || Math.abs(lastDistance - normalizedMax) > 1e-6) {
    distances.push(normalizedMax);
  }

  return distances.map((distanceKm) => ({
    distanceKm,
    fsplDb: roundTo(calculateFsplDb(freqMHz, distanceKm), 2),
  }));
}

/**
 * Returns the arithmetic center frequency (MHz) of a spectrum band.
 */
export function getBandCenterFrequencyMHz(band: SpectrumBand): number {
  return roundTo((band.minMHz + band.maxMHz) / 2, 3);
}

/**
 * Formats a frequency in MHz into a readable Indonesian-locale MHz or GHz label.
 */
export function formatFrequency(freqMHz: number): string {
  if (!Number.isFinite(freqMHz) || freqMHz <= 0) {
    return 'N/A';
  }
  if (freqMHz >= 1000) {
    return `${ghzFormatter.format(freqMHz / 1000)} GHz`;
  }
  return `${mhzFormatter.format(freqMHz)} MHz`;
}

/**
 * Formats a frequency in MHz into a compact ruler tick label (MHz or GHz),
 * stripping only fractional trailing zeros while preserving integer zeros
 * (for example, 700 MHz stays "700 MHz", while 1800 MHz becomes "1,8 GHz").
 */
export function formatRulerTickLabel(freqMHz: number, spanMHz: number): string {
  if (!Number.isFinite(freqMHz) || freqMHz <= 0) {
    return 'N/A';
  }
  const safeSpan = Number.isFinite(spanMHz) && spanMHz > 0 ? spanMHz : 1000;
  const trimFractional = (raw: string): string =>
    raw.includes('.')
      ? raw.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
      : raw;

  if (freqMHz >= 1000) {
    const ghz = freqMHz / 1000;
    const maxDecimals = safeSpan < 180 ? 3 : safeSpan < 1200 ? 2 : 1;
    return `${trimFractional(ghz.toFixed(maxDecimals)).replace('.', ',')} GHz`;
  }
  const decimals = safeSpan < 30 ? 1 : Number.isInteger(freqMHz) ? 0 : 1;
  return `${trimFractional(freqMHz.toFixed(decimals)).replace('.', ',')} MHz`;
}

/** Formats distance in kilometers with Indonesian locale decimals. */
export function formatDistanceKm(distanceKm: number): string {
  return Number.isFinite(distanceKm)
    ? distanceFormatter.format(distanceKm)
    : 'N/A';
}

/** Formats FSPL in dB with 2 fixed Indonesian locale decimals. */
export function formatFsplDb(fsplDb: number): string {
  return Number.isFinite(fsplDb) ? fsplFormatter.format(fsplDb) : 'N/A';
}

/** Formats wavelength in meters (3–4 decimals) for RF readouts. */
export function formatWavelengthMeters(meters: number): string {
  return Number.isFinite(meters)
    ? wavelengthMeterFormatter.format(meters)
    : 'N/A';
}

/** Formats wavelength in centimeters (2 fixed decimals) for RF readouts. */
export function formatWavelengthCm(cm: number): string {
  return Number.isFinite(cm) ? wavelengthCmFormatter.format(cm) : 'N/A';
}

/**
 * Finds the nearest spectrum bands to a target frequency (in MHz), ordered by
 * distance to the closest band edge (tie-broken by distance to band center).
 */
export function findNearestBands(
  bands: readonly SpectrumBand[],
  targetFreqMHz: number,
  limit = 3,
): SpectrumBand[] {
  if (
    !Number.isFinite(targetFreqMHz) ||
    targetFreqMHz <= 0 ||
    bands.length === 0 ||
    limit <= 0
  ) {
    return [];
  }

  return [...bands]
    .map((band) => {
      const edgeDistance =
        targetFreqMHz < band.minMHz
          ? band.minMHz - targetFreqMHz
          : targetFreqMHz > band.maxMHz
            ? targetFreqMHz - band.maxMHz
            : 0;
      const centerDistance = Math.abs(
        getBandCenterFrequencyMHz(band) - targetFreqMHz,
      );
      return { band, edgeDistance, centerDistance };
    })
    .sort((a, b) => {
      if (a.edgeDistance !== b.edgeDistance) {
        return a.edgeDistance - b.edgeDistance;
      }
      return a.centerDistance - b.centerDistance;
    })
    .slice(0, limit)
    .map((entry) => entry.band);
}

function toFiniteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

function computeHaversineKmInternal(tx: GeoPoint, rx: GeoPoint): number {
  if (
    !Number.isFinite(tx.lat) ||
    !Number.isFinite(tx.lon) ||
    !Number.isFinite(rx.lat) ||
    !Number.isFinite(rx.lon)
  ) {
    return 0;
  }

  const dLat = toRadians(rx.lat - tx.lat);
  const dLon = toRadians(rx.lon - tx.lon);
  const lat1 = toRadians(tx.lat);
  const lat2 = toRadians(rx.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const a = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  const c = 2 * Math.asin(Math.min(1, Math.sqrt(Math.max(0, a))));
  const distanceKm = EARTH_RADIUS_KM * c;

  return Number.isFinite(distanceKm) ? distanceKm : 0;
}

function computeAzimuthDegInternal(from: GeoPoint, to: GeoPoint): number {
  if (
    !Number.isFinite(from.lat) ||
    !Number.isFinite(from.lon) ||
    !Number.isFinite(to.lat) ||
    !Number.isFinite(to.lon)
  ) {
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

  const bearing = (toDegrees(Math.atan2(y, x)) + 360) % 360;
  return Number.isFinite(bearing) ? bearing : 0;
}

function computeElevationAngleDegInternal(
  txAntElevM: number,
  rxAntElevM: number,
  distanceKm: number,
  kFactor: number,
): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    return 0;
  }

  const safeK = Number.isFinite(kFactor) && kFactor > 0 ? kFactor : DEFAULT_K_FACTOR;
  const curvatureDropM =
    ((distanceKm * distanceKm) / (2 * safeK * EARTH_RADIUS_KM)) * 1000;
  const deltaHeightM = rxAntElevM - txAntElevM - curvatureDropM;
  const angleDeg = toDegrees(Math.atan2(deltaHeightM, distanceKm * 1000));

  return Number.isFinite(angleDeg) ? angleDeg : 0;
}

function sortAndFilterTerrain(
  terrainProfile: readonly TerrainSample[],
): TerrainSample[] {
  return terrainProfile
    .filter(
      (sample) =>
        Number.isFinite(sample.distanceKm) &&
        Number.isFinite(sample.groundElevationM),
    )
    .slice()
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

function interpolateGroundElevationM(
  distanceKm: number,
  totalDistanceKm: number,
  txGroundM: number,
  rxGroundM: number,
  sortedTerrain: readonly TerrainSample[],
): number {
  if (sortedTerrain.length === 0) {
    if (totalDistanceKm <= 0) {
      return txGroundM;
    }
    const t = Math.max(0, Math.min(1, distanceKm / totalDistanceKm));
    return txGroundM + (rxGroundM - txGroundM) * t;
  }

  if (distanceKm <= sortedTerrain[0].distanceKm) {
    return sortedTerrain[0].groundElevationM;
  }

  const last = sortedTerrain[sortedTerrain.length - 1];
  if (distanceKm >= last.distanceKm) {
    return last.groundElevationM;
  }

  for (let i = 1; i < sortedTerrain.length; i += 1) {
    const prev = sortedTerrain[i - 1];
    const curr = sortedTerrain[i];
    if (distanceKm <= curr.distanceKm) {
      const span = curr.distanceKm - prev.distanceKm;
      if (span <= 0) {
        return curr.groundElevationM;
      }
      const ratio = (distanceKm - prev.distanceKm) / span;
      return (
        prev.groundElevationM +
        (curr.groundElevationM - prev.groundElevationM) * ratio
      );
    }
  }

  return last.groundElevationM;
}

function interpolateRainCoefficients(freqGHz: number): {
  k: number;
  alpha: number;
} {
  const first = RAIN_COEFF_ANCHORS[0];
  if (freqGHz <= first.freqGHz) {
    return { k: first.k, alpha: first.alpha };
  }

  const last = RAIN_COEFF_ANCHORS[RAIN_COEFF_ANCHORS.length - 1];
  if (freqGHz >= last.freqGHz) {
    return { k: last.k, alpha: last.alpha };
  }

  for (let i = 1; i < RAIN_COEFF_ANCHORS.length; i += 1) {
    const prev = RAIN_COEFF_ANCHORS[i - 1];
    const curr = RAIN_COEFF_ANCHORS[i];
    if (freqGHz <= curr.freqGHz) {
      const logRatio =
        (Math.log10(freqGHz) - Math.log10(prev.freqGHz)) /
        (Math.log10(curr.freqGHz) - Math.log10(prev.freqGHz));
      const logK =
        Math.log10(prev.k) +
        (Math.log10(curr.k) - Math.log10(prev.k)) * logRatio;
      const alpha = prev.alpha + (curr.alpha - prev.alpha) * logRatio;
      return { k: 10 ** logK, alpha };
    }
  }

  return { k: last.k, alpha: last.alpha };
}

interface ClearanceAnalysis {
  minClearancePct: number;
  maxVParam: number;
  criticalDistanceKm: number | null;
}

function resolveEndpointGroundElevations(
  txPoint: GeoPoint,
  rxPoint: GeoPoint,
  sortedTerrain: readonly TerrainSample[],
): { txGroundM: number; rxGroundM: number } {
  const txGroundM =
    txPoint.elevationM !== undefined && Number.isFinite(txPoint.elevationM)
      ? txPoint.elevationM
      : sortedTerrain.length > 0
        ? sortedTerrain[0].groundElevationM
        : 0;
  const rxGroundM =
    rxPoint.elevationM !== undefined && Number.isFinite(rxPoint.elevationM)
      ? rxPoint.elevationM
      : sortedTerrain.length > 0
        ? sortedTerrain[sortedTerrain.length - 1].groundElevationM
        : 0;

  return { txGroundM, rxGroundM };
}

function analyzePathClearance(
  freqMHz: number,
  distanceKm: number,
  txGroundM: number,
  rxGroundM: number,
  txTowerHeightM: number,
  rxTowerHeightM: number,
  kFactor: number,
  sortedTerrain: readonly TerrainSample[],
  obstacles: readonly ManualObstacle[],
): ClearanceAnalysis {
  if (
    !Number.isFinite(freqMHz) ||
    freqMHz <= 0 ||
    !Number.isFinite(distanceKm) ||
    distanceKm <= 0
  ) {
    return {
      minClearancePct: 0,
      maxVParam: Number.NEGATIVE_INFINITY,
      criticalDistanceKm: null,
    };
  }

  const txAntElevM = txGroundM + Math.max(0, txTowerHeightM);
  const rxAntElevM = rxGroundM + Math.max(0, rxTowerHeightM);

  const checkPoints: { d1Km: number; obstacleTopM: number }[] = [];

  for (const sample of sortedTerrain) {
    if (sample.distanceKm > 0 && sample.distanceKm < distanceKm) {
      checkPoints.push({
        d1Km: sample.distanceKm,
        obstacleTopM: sample.groundElevationM,
      });
    }
  }

  for (const obstacle of obstacles) {
    if (
      !Number.isFinite(obstacle.distanceKm) ||
      !Number.isFinite(obstacle.heightM) ||
      obstacle.distanceKm <= 0 ||
      obstacle.distanceKm >= distanceKm ||
      obstacle.heightM < 0
    ) {
      continue;
    }

    const groundAtObstacleM = interpolateGroundElevationM(
      obstacle.distanceKm,
      distanceKm,
      txGroundM,
      rxGroundM,
      sortedTerrain,
    );
    checkPoints.push({
      d1Km: obstacle.distanceKm,
      obstacleTopM: groundAtObstacleM + obstacle.heightM,
    });
  }

  // Fallback to midpoint earth-bulge check when no terrain or obstacles exist.
  if (checkPoints.length === 0) {
    const midKm = distanceKm / 2;
    checkPoints.push({
      d1Km: midKm,
      obstacleTopM: interpolateGroundElevationM(
        midKm,
        distanceKm,
        txGroundM,
        rxGroundM,
        sortedTerrain,
      ),
    });
  }

  let minClearancePct = Number.POSITIVE_INFINITY;
  let maxVParam = Number.NEGATIVE_INFINITY;
  let criticalDistanceKm: number | null = null;

  for (const point of checkPoints) {
    const d1 = point.d1Km;
    const d2 = distanceKm - d1;
    if (d1 <= 0 || d2 <= 0) {
      continue;
    }

    const losElevM = txAntElevM + ((rxAntElevM - txAntElevM) * d1) / distanceKm;
    const bulgeM = calculateEarthBulgeMeters(d1, d2, kFactor);
    const effectiveObstacleElevM = point.obstacleTopM + bulgeM;
    const clearanceM = losElevM - effectiveObstacleElevM;
    const fresnelM = calculateFresnelRadiusMeters(freqMHz, d1, d2);

    if (fresnelM <= 0) {
      continue;
    }

    const clearancePct = (clearanceM / fresnelM) * 100;
    const vParam = (Math.SQRT2 * (effectiveObstacleElevM - losElevM)) / fresnelM;

    if (clearancePct < minClearancePct) {
      minClearancePct = clearancePct;
      criticalDistanceKm = d1;
    }
    if (vParam > maxVParam) {
      maxVParam = vParam;
    }
  }

  if (!Number.isFinite(minClearancePct)) {
    return {
      minClearancePct: 100,
      maxVParam: Number.NEGATIVE_INFINITY,
      criticalDistanceKm: null,
    };
  }

  return { minClearancePct, maxVParam, criticalDistanceKm };
}

function classifyLinkQuality(fadeMarginDb: number): LinkQualityStatus {
  if (!Number.isFinite(fadeMarginDb) || fadeMarginDb < 0) {
    return 'NO_LINK';
  }
  if (fadeMarginDb >= 20) {
    return 'EXCELLENT';
  }
  if (fadeMarginDb >= 10) {
    return 'GOOD';
  }
  return 'MARGINAL';
}

/**
 * Validates transmit EIRP (dBm) against regulatory class-license limits on the band.
 */
export function checkEirpCompliance(
  eirpDbm: number,
  band: SpectrumBand | null | undefined,
): EirpComplianceResult {
  const safeEirp = roundTo(toFiniteOr(eirpDbm, 0), 2);
  const limit = band?.eirpLimit;

  if (!limit || !Number.isFinite(limit.maxEirpDbm)) {
    return {
      hasLimit: false,
      eirpDbm: safeEirp,
      maxEirpDbm: null,
      isCompliant: true,
      marginDb: null,
      message:
        'Tidak ada batas EIRP Izin Kelas tercantum untuk pita ini; ikuti ketentuan IPFR atau ISR.',
    };
  }

  const maxEirpDbm = roundTo(limit.maxEirpDbm, 2);
  const marginDb = roundTo(maxEirpDbm - safeEirp, 2);
  const isCompliant = safeEirp <= maxEirpDbm + 1e-9;

  return {
    hasLimit: true,
    eirpDbm: safeEirp,
    maxEirpDbm,
    isCompliant,
    marginDb,
    message: isCompliant
      ? `Patuh batas Izin Kelas (${maxEirpDbm} dBm EIRP), sisa margin ${formatFsplDb(Math.max(0, marginDb))} dB.`
      : `Melebihi batas Izin Kelas (${maxEirpDbm} dBm EIRP) sebesar ${formatFsplDb(Math.abs(marginDb))} dB. Turunkan daya Tx atau gain antena.`,
  };
}

/**
 * Calculates effective Earth-bulge height (meters) for atmospheric k-factor.
 * Formula: h = (d1 * d2) / (2 * k * R_e) * 1000.
 */
export function calculateEarthBulgeMeters(
  d1Km: number,
  d2Km: number,
  kFactor = DEFAULT_K_FACTOR,
): number {
  if (
    !Number.isFinite(d1Km) ||
    !Number.isFinite(d2Km) ||
    !Number.isFinite(kFactor) ||
    d1Km <= 0 ||
    d2Km <= 0 ||
    kFactor <= 0
  ) {
    return 0;
  }

  const bulgeM = ((d1Km * d2Km) / (2 * kFactor * EARTH_RADIUS_KM)) * 1000;
  return Number.isFinite(bulgeM) ? bulgeM : 0;
}

/**
 * Calculates 1st Fresnel Zone radius (meters) at distances d1Km and d2Km.
 * Uses exact wavelength lambda = c / f so F1 = sqrt(lambda * d1 * d2 / (d1 + d2)).
 */
export function calculateFresnelRadiusMeters(
  freqMHz: number,
  d1Km: number,
  d2Km: number,
): number {
  if (
    !Number.isFinite(freqMHz) ||
    !Number.isFinite(d1Km) ||
    !Number.isFinite(d2Km) ||
    freqMHz <= 0 ||
    d1Km <= 0 ||
    d2Km <= 0
  ) {
    return 0;
  }

  const wavelengthM = calculateWavelengthMeters(freqMHz);
  const d1M = d1Km * 1000;
  const d2M = d2Km * 1000;
  const radiusM = Math.sqrt((wavelengthM * d1M * d2M) / (d1M + d2M));

  return Number.isFinite(radiusM) ? radiusM : 0;
}

/**
 * Approximates single knife-edge diffraction loss (dB) per ITU-R P.526.
 * Returns 0 dB when Fresnel-Kirchhoff parameter v <= -0.78.
 */
export function calculateKnifeEdgeDiffractionLossDb(vParam: number): number {
  if (!Number.isFinite(vParam) || vParam <= -0.78) {
    return 0;
  }

  const shifted = vParam - 0.1;
  const inside = Math.sqrt(shifted * shifted + 1) + shifted;
  if (!Number.isFinite(inside) || inside <= 0) {
    return 0;
  }

  const lossDb = 6.9 + 20 * Math.log10(inside);
  return Number.isFinite(lossDb) && lossDb > 0 ? lossDb : 0;
}

/**
 * Estimates tropical rain attenuation (dB) across a terrestrial link using
 * interpolated ITU-R P.838-3 power-law coefficients and ITU-R P.530 path reduction.
 */
export function calculateRainAttenuationDb(
  freqMHz: number,
  distanceKm: number,
  rainRateMmHr: number,
): number {
  if (
    !Number.isFinite(freqMHz) ||
    !Number.isFinite(distanceKm) ||
    !Number.isFinite(rainRateMmHr) ||
    freqMHz <= 0 ||
    distanceKm <= 0 ||
    rainRateMmHr <= 0
  ) {
    return 0;
  }

  const freqGHz = freqMHz / 1000;
  // Rain attenuation is negligible below 1 GHz (VHF / low UHF).
  if (freqGHz < 1) {
    return 0;
  }

  const { k, alpha } = interpolateRainCoefficients(freqGHz);
  const specificLossDbPerKm = k * rainRateMmHr ** alpha;
  const effectiveRainRate = Math.min(rainRateMmHr, 100);
  const d0Km = 35 * Math.exp(-0.015 * effectiveRainRate);
  const reductionFactor = d0Km > 0 ? 1 / (1 + distanceKm / d0Km) : 1;
  const totalRainLossDb = specificLossDbPerKm * distanceKm * reductionFactor;

  return Number.isFinite(totalRainLossDb) && totalRainLossDb > 0
    ? totalRainLossDb
    : 0;
}

/**
 * Computes full terrestrial RF link budget including EIRP compliance, FSPL,
 * Fresnel clearance, knife-edge diffraction loss, tropical rain attenuation,
 * RSL, fade margin, thermal noise floor, SNR, Shannon capacity, and link status.
 */
export function calculateLinkBudget(
  input: LinkBudgetInput,
  terrainProfile: readonly TerrainSample[],
  obstacles: readonly ManualObstacle[],
  band?: SpectrumBand | null,
): LinkBudgetResult {
  const safeFreqMHz = Math.max(0, toFiniteOr(input.freqMHz, 0));
  const safeTxPower = toFiniteOr(input.txPowerDbm, 0);
  const safeTxGain = toFiniteOr(input.txAntennaGainDbi, 0);
  const safeRxGain = toFiniteOr(input.rxAntennaGainDbi, 0);
  const safeTxCableLoss = Math.max(0, toFiniteOr(input.txCableLossDb, 0));
  const safeRxCableLoss = Math.max(0, toFiniteOr(input.rxCableLossDb, 0));
  const safeBandwidthMHz = Math.max(0, toFiniteOr(input.bandwidthMHz, 0));
  const safeRxSensitivity = toFiniteOr(input.rxSensitivityDbm, -90);
  const safeTxTowerH = Math.max(0, toFiniteOr(input.txTowerHeightM, 0));
  const safeRxTowerH = Math.max(0, toFiniteOr(input.rxTowerHeightM, 0));
  const safeRainRate = Math.max(0, toFiniteOr(input.rainRateMmHr, 0));
  const safeKFactor =
    input.kFactor !== undefined &&
    Number.isFinite(input.kFactor) &&
    input.kFactor > 0
      ? input.kFactor
      : DEFAULT_K_FACTOR;
  const safeNoiseFigureDb =
    input.noiseFigureDb !== undefined && Number.isFinite(input.noiseFigureDb)
      ? Math.max(0, input.noiseFigureDb)
      : DEFAULT_NOISE_FIGURE_DB;

  const eirpDbm = safeTxPower + safeTxGain - safeTxCableLoss;
  const resolvedBand =
    band !== undefined
      ? band
      : SPECTRUM_BANDS.find((entry) => entry.id === input.bandId) ?? null;
  const eirpCompliance = checkEirpCompliance(eirpDbm, resolvedBand);

  const distanceKm = computeHaversineKmInternal(input.txPoint, input.rxPoint);
  const azimuthTxToRxDeg = computeAzimuthDegInternal(
    input.txPoint,
    input.rxPoint,
  );
  const azimuthRxToTxDeg = computeAzimuthDegInternal(
    input.rxPoint,
    input.txPoint,
  );
  const wavelengthMeters = calculateWavelengthMeters(safeFreqMHz);
  const thermalNoiseDbm =
    safeBandwidthMHz > 0
      ? -174 + 10 * Math.log10(safeBandwidthMHz * 1_000_000) + safeNoiseFigureDb
      : -174 + safeNoiseFigureDb;

  if (distanceKm <= 0 || safeFreqMHz <= 0) {
    return {
      distanceKm: roundTo(distanceKm, 3),
      azimuthTxToRxDeg: roundTo(azimuthTxToRxDeg, 2),
      azimuthRxToTxDeg: roundTo(azimuthRxToTxDeg, 2),
      elevationAngleDeg: 0,
      eirpDbm: roundTo(eirpDbm, 2),
      wavelengthMeters,
      fsplDb: 0,
      diffractionLossDb: 0,
      rainLossDb: 0,
      totalPathLossDb: 0,
      rslDbm: 0,
      fadeMarginDb: 0,
      thermalNoiseDbm: roundTo(thermalNoiseDbm, 2),
      snrDb: 0,
      shannonCapacityMbps: 0,
      minFresnelClearancePct: 0,
      status: 'NO_LINK',
      eirpCompliance,
    };
  }

  const sortedTerrain = sortAndFilterTerrain(terrainProfile);
  const { txGroundM, rxGroundM } = resolveEndpointGroundElevations(
    input.txPoint,
    input.rxPoint,
    sortedTerrain,
  );
  const elevationAngleDeg = computeElevationAngleDegInternal(
    txGroundM + safeTxTowerH,
    rxGroundM + safeRxTowerH,
    distanceKm,
    safeKFactor,
  );

  const clearance = analyzePathClearance(
    safeFreqMHz,
    distanceKm,
    txGroundM,
    rxGroundM,
    safeTxTowerH,
    safeRxTowerH,
    safeKFactor,
    sortedTerrain,
    obstacles,
  );

  const fsplDb = calculateFsplDb(safeFreqMHz, distanceKm);
  const diffractionLossDb = calculateKnifeEdgeDiffractionLossDb(
    clearance.maxVParam,
  );
  const rainLossDb = calculateRainAttenuationDb(
    safeFreqMHz,
    distanceKm,
    safeRainRate,
  );
  const totalPathLossDb = fsplDb + diffractionLossDb + rainLossDb;
  const rslDbm = eirpDbm - totalPathLossDb + safeRxGain - safeRxCableLoss;
  const fadeMarginDb = rslDbm - safeRxSensitivity;
  const snrDb = rslDbm - thermalNoiseDbm;

  const shannonCapacityMbps =
    safeBandwidthMHz > 0
      ? safeBandwidthMHz *
        Math.log2(1 + 10 ** (Math.max(-30, Math.min(80, snrDb)) / 10))
      : 0;

  return {
    distanceKm: roundTo(distanceKm, 3),
    azimuthTxToRxDeg: roundTo(azimuthTxToRxDeg, 2),
    azimuthRxToTxDeg: roundTo(azimuthRxToTxDeg, 2),
    elevationAngleDeg: roundTo(elevationAngleDeg, 2),
    eirpDbm: roundTo(eirpDbm, 2),
    wavelengthMeters,
    fsplDb: roundTo(fsplDb, 2),
    diffractionLossDb: roundTo(diffractionLossDb, 2),
    rainLossDb: roundTo(rainLossDb, 2),
    totalPathLossDb: roundTo(totalPathLossDb, 2),
    rslDbm: roundTo(rslDbm, 2),
    fadeMarginDb: roundTo(fadeMarginDb, 2),
    thermalNoiseDbm: roundTo(thermalNoiseDbm, 2),
    snrDb: roundTo(snrDb, 2),
    shannonCapacityMbps: roundTo(
      Number.isFinite(shannonCapacityMbps) ? shannonCapacityMbps : 0,
      2,
    ),
    minFresnelClearancePct: roundTo(clearance.minClearancePct, 1),
    status: classifyLinkQuality(fadeMarginDb),
    eirpCompliance,
  };
}

/**
 * Recommends minimum integer Tx and Rx tower heights (capped at 250 m) so that
 * at least 60% of the 1st Fresnel Zone clears terrain, Earth bulge, and obstacles.
 */
export function optimizeTowerHeights(
  input: LinkBudgetInput,
  terrainProfile: readonly TerrainSample[],
  obstacles: readonly ManualObstacle[],
): TowerOptimizationResult {
  const safeFreqMHz = Math.max(0, toFiniteOr(input.freqMHz, 0));
  const baseTx = Math.max(0, Math.ceil(toFiniteOr(input.txTowerHeightM, 0)));
  const baseRx = Math.max(0, Math.ceil(toFiniteOr(input.rxTowerHeightM, 0)));
  const safeKFactor =
    input.kFactor !== undefined &&
    Number.isFinite(input.kFactor) &&
    input.kFactor > 0
      ? input.kFactor
      : DEFAULT_K_FACTOR;
  const distanceKm = computeHaversineKmInternal(input.txPoint, input.rxPoint);

  if (distanceKm <= 0 || safeFreqMHz <= 0) {
    return {
      txTowerHeightM: baseTx,
      rxTowerHeightM: baseRx,
      clearancePct: 0,
      criticalDistanceKm: null,
      alreadyClear: false,
      notes: 'Jarak lintasan atau frekuensi tidak valid untuk optimasi menara.',
    };
  }

  const sortedTerrain = sortAndFilterTerrain(terrainProfile);
  const { txGroundM, rxGroundM } = resolveEndpointGroundElevations(
    input.txPoint,
    input.rxPoint,
    sortedTerrain,
  );

  const check = (txH: number, rxH: number): ClearanceAnalysis =>
    analyzePathClearance(
      safeFreqMHz,
      distanceKm,
      txGroundM,
      rxGroundM,
      txH,
      rxH,
      safeKFactor,
      sortedTerrain,
      obstacles,
    );

  const initial = check(baseTx, baseRx);
  if (initial.minClearancePct >= MIN_FRESNEL_CLEARANCE_TARGET_PCT) {
    return {
      txTowerHeightM: baseTx,
      rxTowerHeightM: baseRx,
      clearancePct: roundTo(initial.minClearancePct, 1),
      criticalDistanceKm:
        initial.criticalDistanceKm !== null
          ? roundTo(initial.criticalDistanceKm, 2)
          : null,
      alreadyClear: true,
      notes:
        'Tinggi menara saat ini sudah memenuhi clearance minimal 60% Zona Fresnel ke-1.',
    };
  }

  let optTx = Math.min(MAX_OPTIMIZED_TOWER_HEIGHT_M, baseTx);
  let optRx = Math.min(MAX_OPTIMIZED_TOWER_HEIGHT_M, baseRx);
  let best = check(optTx, optRx);

  // Raise both towers in 1 m steps up to the cap so loop always terminates.
  let steps = 0;
  while (
    best.minClearancePct < MIN_FRESNEL_CLEARANCE_TARGET_PCT &&
    steps < MAX_OPTIMIZED_TOWER_HEIGHT_M &&
    (optTx < MAX_OPTIMIZED_TOWER_HEIGHT_M || optRx < MAX_OPTIMIZED_TOWER_HEIGHT_M)
  ) {
    if (optTx < MAX_OPTIMIZED_TOWER_HEIGHT_M) {
      optTx += 1;
    }
    if (optRx < MAX_OPTIMIZED_TOWER_HEIGHT_M) {
      optRx += 1;
    }
    best = check(optTx, optRx);
    steps += 1;
  }

  // Trim whichever tower is less critical to avoid unnecessary height.
  if (best.minClearancePct >= MIN_FRESNEL_CLEARANCE_TARGET_PCT) {
    while (optTx > baseTx) {
      const candidate = check(optTx - 1, optRx);
      if (candidate.minClearancePct >= MIN_FRESNEL_CLEARANCE_TARGET_PCT) {
        optTx -= 1;
        best = candidate;
      } else {
        break;
      }
    }
    while (optRx > baseRx) {
      const candidate = check(optTx, optRx - 1);
      if (candidate.minClearancePct >= MIN_FRESNEL_CLEARANCE_TARGET_PCT) {
        optRx -= 1;
        best = candidate;
      } else {
        break;
      }
    }

    return {
      txTowerHeightM: optTx,
      rxTowerHeightM: optRx,
      clearancePct: roundTo(best.minClearancePct, 1),
      criticalDistanceKm:
        best.criticalDistanceKm !== null
          ? roundTo(best.criticalDistanceKm, 2)
          : null,
      alreadyClear: false,
      notes: `Rekomendasi minimum Tx ${optTx} m / Rx ${optRx} m untuk mencapai clearance ${roundTo(best.minClearancePct, 1)}% Zona Fresnel ke-1.`,
    };
  }

  return {
    txTowerHeightM: optTx,
    rxTowerHeightM: optRx,
    clearancePct: roundTo(best.minClearancePct, 1),
    criticalDistanceKm:
      best.criticalDistanceKm !== null
        ? roundTo(best.criticalDistanceKm, 2)
        : null,
    alreadyClear: false,
    notes: `Batas maksimum ${MAX_OPTIMIZED_TOWER_HEIGHT_M} m tercapai; pertimbangkan memindahkan lokasi atau menambah repeater karena clearance baru ${roundTo(best.minClearancePct, 1)}%.`,
  };
}
