import type {
  GeoPoint,
  LinkBudgetInput,
  LinkBudgetResult,
  ManualObstacle,
  RainConditionPreset,
  SpectrumBand,
  TerrainSample,
} from '../types/spectrum';

export const PROJECT_APP_ID = 'spectrum-id' as const;
export const PROJECT_SCHEMA_VERSION = 1 as const;
export const MAX_MANUAL_OBSTACLES = 3;

const VALID_RAIN_PRESETS: readonly RainConditionPreset[] = [
  'clear',
  'moderate',
  'tropical-heavy',
  'live',
];

export interface LinkReportCsvPayload {
  band: SpectrumBand;
  input: LinkBudgetInput;
  result: LinkBudgetResult;
  terrainProfile: readonly TerrainSample[];
  obstacles: readonly ManualObstacle[];
  rainPreset?: RainConditionPreset;
  exportedAt?: string;
}

export interface LinkProjectData {
  input: LinkBudgetInput;
  rainPreset: RainConditionPreset;
  obstacles: ManualObstacle[];
  terrainProfile?: TerrainSample[];
}

export interface LinkProjectFile {
  app: typeof PROJECT_APP_ID;
  schemaVersion: typeof PROJECT_SCHEMA_VERSION;
  exportedAt: string;
  data: LinkProjectData;
}

export type ParseProjectResult =
  | { ok: true; data: LinkProjectFile }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isRainPreset(value: unknown): value is RainConditionPreset {
  return (
    typeof value === 'string' &&
    (VALID_RAIN_PRESETS as readonly string[]).includes(value)
  );
}

const NUMERIC_STRING_REGEX = /^-?\d+(?:\.\d+)?$/;

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }

  let text = String(value);

  // Neutralize spreadsheet formula prefixes on free text while preserving numeric strings (e.g. -74.00, -5.36451).
  if (
    typeof value === 'string' &&
    /^[=+\-\t\r@]/.test(text) &&
    !NUMERIC_STRING_REGEX.test(text.trim())
  ) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

function formatNumberForCsv(value: number, decimals: number): string {
  return Number.isFinite(value) ? value.toFixed(decimals) : '';
}

function sanitizeFilename(rawName: string, extension: string): string {
  const base = rawName
    .trim()
    .replace(/[<>:"/\\|?*]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const safeBase = base.length > 0 ? base : 'spectrum-id-report';
  return safeBase.toLowerCase().endsWith(extension)
    ? safeBase
    : `${safeBase}${extension}`;
}

function triggerBlobDownload(
  filename: string,
  content: string,
  mimeType: string,
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  try {
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * Builds a UTF-8 BOM CSV report containing Link Budget summary parameters,
 * calculated RF metrics, manual obstacles, and the terrain elevation profile.
 */
export function buildLinkReportCsv(payload: LinkReportCsvPayload): string {
  const { band, input, result, terrainProfile, obstacles } = payload;
  const exportedAt = payload.exportedAt ?? new Date().toISOString();
  const rainPreset = payload.rainPreset ?? 'clear';

  const rows: (string | number | boolean | null | undefined)[][] = [
    ['Parameter', 'Nilai', 'Satuan', 'Catatan'],
    ['Aplikasi', PROJECT_APP_ID, '', 'Laporan perencanaan link RF (TASFRI 2026)'],
    ['Waktu Ekspor', exportedAt, 'ISO-8601', ''],
    ['Pita Frekuensi', band.name, '', `${band.id} (${band.regulationRef})`],
    ['Frekuensi Kerja', formatNumberForCsv(input.freqMHz, 3), 'MHz', ''],
    ['Titik Tx', `${input.txPoint.lat.toFixed(6)}, ${input.txPoint.lon.toFixed(6)}`, 'deg', input.txPoint.label ?? ''],
    ['Titik Rx', `${input.rxPoint.lat.toFixed(6)}, ${input.rxPoint.lon.toFixed(6)}`, 'deg', input.rxPoint.label ?? ''],
    ['Jarak Geodesik', formatNumberForCsv(result.distanceKm, 3), 'km', ''],
    ['Azimuth Tx ke Rx', formatNumberForCsv(result.azimuthTxToRxDeg, 2), 'deg', ''],
    ['Azimuth Rx ke Tx', formatNumberForCsv(result.azimuthRxToTxDeg, 2), 'deg', ''],
    ['Sudut Elevasi / Tilt', formatNumberForCsv(result.elevationAngleDeg, 2), 'deg', ''],
    ['Tinggi Menara Tx', formatNumberForCsv(input.txTowerHeightM, 1), 'm', ''],
    ['Tinggi Menara Rx', formatNumberForCsv(input.rxTowerHeightM, 1), 'm', ''],
    ['Daya Pancar Tx', formatNumberForCsv(input.txPowerDbm, 2), 'dBm', ''],
    ['Gain Antena Tx', formatNumberForCsv(input.txAntennaGainDbi, 2), 'dBi', ''],
    ['Gain Antena Rx', formatNumberForCsv(input.rxAntennaGainDbi, 2), 'dBi', ''],
    ['Cable Loss Tx', formatNumberForCsv(input.txCableLossDb, 2), 'dB', ''],
    ['Cable Loss Rx', formatNumberForCsv(input.rxCableLossDb, 2), 'dB', ''],
    ['Bandwidth Kanal', formatNumberForCsv(input.bandwidthMHz, 3), 'MHz', ''],
    ['Sensitivitas Rx', formatNumberForCsv(input.rxSensitivityDbm, 2), 'dBm', ''],
    ['Curah Hujan', formatNumberForCsv(input.rainRateMmHr, 2), 'mm/jam', `Mode: ${rainPreset}`],
    ['EIRP', formatNumberForCsv(result.eirpDbm, 2), 'dBm', result.eirpCompliance.message],
    ['Kepatuhan EIRP', result.eirpCompliance.isCompliant ? 'PATUH' : 'MELEBIHI BATAS', '', result.eirpCompliance.hasLimit ? `Batas ${result.eirpCompliance.maxEirpDbm} dBm` : 'Tidak ada batas Izin Kelas'],
    ['Panjang Gelombang', formatNumberForCsv(result.wavelengthMeters, 4), 'm', ''],
    ['FSPL', formatNumberForCsv(result.fsplDb, 2), 'dB', ''],
    ['Diffraction Loss', formatNumberForCsv(result.diffractionLossDb, 2), 'dB', 'Aproksimasi ITU-R P.526'],
    ['Rain Loss', formatNumberForCsv(result.rainLossDb, 2), 'dB', 'Model redaman hujan tropis'],
    ['Total Path Loss', formatNumberForCsv(result.totalPathLossDb, 2), 'dB', ''],
    ['RSL', formatNumberForCsv(result.rslDbm, 2), 'dBm', ''],
    ['Fade Margin', formatNumberForCsv(result.fadeMarginDb, 2), 'dB', ''],
    ['Thermal Noise Floor', formatNumberForCsv(result.thermalNoiseDbm, 2), 'dBm', ''],
    ['SNR', formatNumberForCsv(result.snrDb, 2), 'dB', ''],
    ['Kapasitas Shannon', formatNumberForCsv(result.shannonCapacityMbps, 2), 'Mbps', 'Batas teoritis'],
    ['Clearance Fresnel Minimum', formatNumberForCsv(result.minFresnelClearancePct, 1), '%', 'Zona Fresnel ke-1'],
    ['Status Link', result.status, '', ''],
  ];

  if (obstacles.length > 0) {
    rows.push([]);
    rows.push(['Penghalang Manual', 'Jarak_km', 'Tinggi_m', 'ID']);
    for (const obs of obstacles) {
      rows.push([
        obs.name,
        formatNumberForCsv(obs.distanceKm, 3),
        formatNumberForCsv(obs.heightM, 1),
        obs.id,
      ]);
    }
  }

  rows.push([]);
  rows.push(['titik', 'jarak_km', 'latitude', 'longitude', 'elevasi_m']);
  terrainProfile.forEach((sample, index) => {
    rows.push([
      index + 1,
      formatNumberForCsv(sample.distanceKm, 4),
      formatNumberForCsv(sample.lat, 6),
      formatNumberForCsv(sample.lon, 6),
      formatNumberForCsv(sample.groundElevationM, 1),
    ]);
  });

  const csvBody = rows
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\r\n');

  return `\uFEFF${csvBody}`;
}

/**
 * Triggers a CSV download and revokes the object URL after a short delay.
 */
export function downloadCsvReport(filename: string, csvContent: string): void {
  const safeName = sanitizeFilename(filename, '.csv');
  triggerBlobDownload(safeName, csvContent, 'text/csv;charset=utf-8;');
}

function validateGeoPoint(
  raw: unknown,
  label: string,
): { ok: true; value: GeoPoint } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: `Koordinat ${label} tidak valid.` };
  }

  const lat = raw.lat;
  const lon = raw.lon;
  if (!isFiniteNumber(lat) || lat < -90 || lat > 90) {
    return {
      ok: false,
      error: `Latitude ${label} harus berupa angka antara -90 sampai 90.`,
    };
  }
  if (!isFiniteNumber(lon) || lon < -180 || lon > 180) {
    return {
      ok: false,
      error: `Longitude ${label} harus berupa angka antara -180 sampai 180.`,
    };
  }

  const point: GeoPoint = { lat, lon };
  if (raw.label !== undefined) {
    if (typeof raw.label !== 'string') {
      return { ok: false, error: `Label titik ${label} harus berupa teks.` };
    }
    point.label = raw.label;
  }
  if (raw.elevationM !== undefined) {
    if (!isFiniteNumber(raw.elevationM)) {
      return {
        ok: false,
        error: `Elevasi titik ${label} harus berupa angka valid.`,
      };
    }
    point.elevationM = raw.elevationM;
  }

  return { ok: true, value: point };
}

function validateLinkBudgetInput(
  raw: unknown,
): { ok: true; value: LinkBudgetInput } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: 'Field data.input wajib berupa objek.' };
  }

  const txCheck = validateGeoPoint(raw.txPoint, 'Tx');
  if (!txCheck.ok) {
    return txCheck;
  }
  const rxCheck = validateGeoPoint(raw.rxPoint, 'Rx');
  if (!rxCheck.ok) {
    return rxCheck;
  }

  if (!isNonEmptyString(raw.bandId)) {
    return { ok: false, error: 'Field bandId wajib berupa teks tidak kosong.' };
  }

  const requiredPositive: [keyof LinkBudgetInput, string][] = [
    ['freqMHz', 'Frekuensi (MHz)'],
    ['bandwidthMHz', 'Bandwidth (MHz)'],
  ];
  for (const [key, label] of requiredPositive) {
    const val = raw[key];
    if (!isFiniteNumber(val) || val <= 0) {
      return { ok: false, error: `${label} harus berupa angka lebih dari 0.` };
    }
  }

  const requiredNonNegative: [keyof LinkBudgetInput, string][] = [
    ['txCableLossDb', 'Cable loss Tx (dB)'],
    ['rxCableLossDb', 'Cable loss Rx (dB)'],
    ['txTowerHeightM', 'Tinggi menara Tx (m)'],
    ['rxTowerHeightM', 'Tinggi menara Rx (m)'],
    ['rainRateMmHr', 'Curah hujan (mm/jam)'],
  ];
  for (const [key, label] of requiredNonNegative) {
    const val = raw[key];
    if (!isFiniteNumber(val) || val < 0) {
      return {
        ok: false,
        error: `${label} harus berupa angka valid (>= 0).`,
      };
    }
  }

  const requiredFinite: [keyof LinkBudgetInput, string][] = [
    ['txPowerDbm', 'Daya pancar Tx (dBm)'],
    ['txAntennaGainDbi', 'Gain antena Tx (dBi)'],
    ['rxAntennaGainDbi', 'Gain antena Rx (dBi)'],
    ['rxSensitivityDbm', 'Sensitivitas Rx (dBm)'],
  ];
  for (const [key, label] of requiredFinite) {
    if (!isFiniteNumber(raw[key])) {
      return { ok: false, error: `${label} harus berupa angka valid.` };
    }
  }

  const value: LinkBudgetInput = {
    txPoint: txCheck.value,
    rxPoint: rxCheck.value,
    bandId: raw.bandId,
    freqMHz: raw.freqMHz as number,
    txPowerDbm: raw.txPowerDbm as number,
    txAntennaGainDbi: raw.txAntennaGainDbi as number,
    rxAntennaGainDbi: raw.rxAntennaGainDbi as number,
    txCableLossDb: raw.txCableLossDb as number,
    rxCableLossDb: raw.rxCableLossDb as number,
    bandwidthMHz: raw.bandwidthMHz as number,
    rxSensitivityDbm: raw.rxSensitivityDbm as number,
    txTowerHeightM: raw.txTowerHeightM as number,
    rxTowerHeightM: raw.rxTowerHeightM as number,
    rainRateMmHr: raw.rainRateMmHr as number,
  };

  if (raw.kFactor !== undefined) {
    if (!isFiniteNumber(raw.kFactor) || raw.kFactor <= 0) {
      return { ok: false, error: 'kFactor harus berupa angka lebih dari 0.' };
    }
    value.kFactor = raw.kFactor;
  }

  if (raw.noiseFigureDb !== undefined) {
    if (!isFiniteNumber(raw.noiseFigureDb) || raw.noiseFigureDb < 0) {
      return {
        ok: false,
        error: 'noiseFigureDb harus berupa angka valid (>= 0).',
      };
    }
    value.noiseFigureDb = raw.noiseFigureDb;
  }

  return { ok: true, value };
}

function validateObstacles(
  raw: unknown,
): { ok: true; value: ManualObstacle[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) {
    return {
      ok: false,
      error: 'Field data.obstacles wajib berupa daftar (array).',
    };
  }
  if (raw.length > MAX_MANUAL_OBSTACLES) {
    return {
      ok: false,
      error: `Jumlah penghalang manual maksimal ${MAX_MANUAL_OBSTACLES} item.`,
    };
  }

  const obstacles: ManualObstacle[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!isRecord(item)) {
      return {
        ok: false,
        error: `Penghalang ke-${i + 1} tidak valid.`,
      };
    }
    if (!isNonEmptyString(item.id) || !isNonEmptyString(item.name)) {
      return {
        ok: false,
        error: `Penghalang ke-${i + 1} wajib memiliki id dan nama.`,
      };
    }
    if (!isFiniteNumber(item.distanceKm) || item.distanceKm < 0) {
      return {
        ok: false,
        error: `Jarak penghalang ke-${i + 1} harus berupa angka valid (>= 0).`,
      };
    }
    if (!isFiniteNumber(item.heightM) || item.heightM < 0) {
      return {
        ok: false,
        error: `Tinggi penghalang ke-${i + 1} harus berupa angka valid (>= 0).`,
      };
    }
    obstacles.push({
      id: item.id,
      name: item.name,
      distanceKm: item.distanceKm,
      heightM: item.heightM,
    });
  }

  return { ok: true, value: obstacles };
}

function validateTerrainProfile(
  raw: unknown,
): { ok: true; value: TerrainSample[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) {
    return {
      ok: false,
      error: 'Field data.terrainProfile wajib berupa daftar (array).',
    };
  }

  if (raw.length > 500) {
    return {
      ok: false,
      error: 'Profil elevasi melebihi batas maksimum 500 sampel.',
    };
  }

  const profile: TerrainSample[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!isRecord(item)) {
      return { ok: false, error: `Sampel elevasi ke-${i + 1} tidak valid.` };
    }
    if (!isFiniteNumber(item.distanceKm) || item.distanceKm < 0) {
      return {
        ok: false,
        error: `Jarak sampel elevasi ke-${i + 1} tidak valid.`,
      };
    }
    if (!isFiniteNumber(item.lat) || item.lat < -90 || item.lat > 90) {
      return {
        ok: false,
        error: `Latitude sampel elevasi ke-${i + 1} di luar rentang -90..90.`,
      };
    }
    if (!isFiniteNumber(item.lon) || item.lon < -180 || item.lon > 180) {
      return {
        ok: false,
        error: `Longitude sampel elevasi ke-${i + 1} di luar rentang -180..180.`,
      };
    }
    if (!isFiniteNumber(item.groundElevationM)) {
      return {
        ok: false,
        error: `Nilai elevasi sampel ke-${i + 1} tidak valid.`,
      };
    }
    profile.push({
      distanceKm: item.distanceKm,
      lat: item.lat,
      lon: item.lon,
      groundElevationM: item.groundElevationM,
    });
  }

  return { ok: true, value: profile };
}

/**
 * Serializes a link planning project into a versioned spectrum-id JSON string.
 */
export function serializeProjectJson(
  data: LinkProjectData,
  exportedAt = new Date().toISOString(),
): string {
  const payload: LinkProjectFile = {
    app: PROJECT_APP_ID,
    schemaVersion: PROJECT_SCHEMA_VERSION,
    exportedAt,
    data: {
      input: data.input,
      rainPreset: data.rainPreset,
      obstacles: data.obstacles.slice(0, MAX_MANUAL_OBSTACLES),
      ...(data.terrainProfile !== undefined
        ? { terrainProfile: data.terrainProfile }
        : {}),
    },
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Triggers a client-side JSON download of the serialized link planning project.
 */
export function downloadProjectJson(
  filename: string,
  jsonContent: string,
): void {
  const safeName = sanitizeFilename(filename, '.json');
  triggerBlobDownload(safeName, jsonContent, 'application/json;charset=utf-8;');
}

/**
 * Strictly parses and validates a saved spectrum-id JSON project file.
 * Rejects malformed JSON, unknown schema versions, invalid coordinates,
 * non-finite numbers, or more than 3 manual obstacles.
 */
export function parseProjectJson(rawText: string): ParseProjectResult {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { ok: false, error: 'File JSON kosong.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'Format JSON tidak valid atau file rusak.',
    };
  }

  if (!isRecord(parsed)) {
    return {
      ok: false,
      error: 'Struktur utama file proyek harus berupa objek JSON.',
    };
  }

  if (parsed.app !== PROJECT_APP_ID) {
    return {
      ok: false,
      error: `File bukan proyek ${PROJECT_APP_ID} yang dikenali.`,
    };
  }

  if (parsed.schemaVersion !== PROJECT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Versi skema tidak didukung (ditemukan: ${String(parsed.schemaVersion)}, didukung: ${PROJECT_SCHEMA_VERSION}).`,
    };
  }

  if (!isNonEmptyString(parsed.exportedAt)) {
    return {
      ok: false,
      error: 'Metadata waktu ekspor (exportedAt) tidak ditemukan.',
    };
  }

  if (!isRecord(parsed.data)) {
    return {
      ok: false,
      error: 'Bagian data proyek tidak ditemukan atau tidak valid.',
    };
  }

  const inputCheck = validateLinkBudgetInput(parsed.data.input);
  if (!inputCheck.ok) {
    return inputCheck;
  }

  if (!isRainPreset(parsed.data.rainPreset)) {
    return {
      ok: false,
      error: 'Nilai rainPreset tidak dikenali.',
    };
  }

  const obstaclesCheck = validateObstacles(parsed.data.obstacles);
  if (!obstaclesCheck.ok) {
    return obstaclesCheck;
  }

  const projectData: LinkProjectData = {
    input: inputCheck.value,
    rainPreset: parsed.data.rainPreset,
    obstacles: obstaclesCheck.value,
  };

  if (parsed.data.terrainProfile !== undefined) {
    const terrainCheck = validateTerrainProfile(parsed.data.terrainProfile);
    if (!terrainCheck.ok) {
      return terrainCheck;
    }
    projectData.terrainProfile = terrainCheck.value;
  }

  return {
    ok: true,
    data: {
      app: PROJECT_APP_ID,
      schemaVersion: PROJECT_SCHEMA_VERSION,
      exportedAt: parsed.exportedAt,
      data: projectData,
    },
  };
}

/**
 * Opens browser print dialog for PDF sheet export, temporarily setting a
 * descriptive document title so browsers suggest a clean output filename.
 */
export function triggerPrintReport(documentTitle?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const originalTitle = document.title;
  const trimmedTitle = documentTitle?.trim();

  if (trimmedTitle) {
    document.title = trimmedTitle;
  }

  const restoreTitle = () => {
    document.title = originalTitle;
  };

  if (trimmedTitle) {
    window.addEventListener('afterprint', restoreTitle, { once: true });
    window.setTimeout(restoreTitle, 1500);
  }

  window.print();
}
