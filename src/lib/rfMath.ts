import type {
  FrequencySubRange,
  FsplCurvePoint,
  LicenseType,
  RfCalculationResult,
  ServiceCategory,
  SpectrumBand,
} from '../types/spectrum';

/** Speed of light in vacuum (m/s). */
export const SPEED_OF_LIGHT_MPS = 299_792_458;

/** Constant offset for FSPL formula with distance in km and frequency in MHz. */
export const FSPL_CONSTANT_DB = 32.44;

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
