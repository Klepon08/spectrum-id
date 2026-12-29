/**
 * Kategori dinas radio utama pada dataset TASFRI 2026.
 */
export type ServiceCategory =
  | 'cellular'
  | 'class-license'
  | 'broadcast'
  | 'satellite'
  | 'aviation-maritime';

/**
 * Skema perizinan spektrum frekuensi radio di Indonesia (Komdigi / SDPPI).
 */
export type LicenseType = 'izin-pita' | 'isr' | 'izin-kelas';

/**
 * Pengelompokan rentang spektrum untuk visualisasi SpectrumRibbon.
 */
export type SpectrumRegion = 'VHF' | 'UHF' | 'SHF' | 'mmWave';

/**
 * Status alokasi dinas radio sesuai TASFRI / ITU RR.
 */
export type AllocationStatus = 'Primer' | 'Primer / Sekunder' | 'Sekunder';

/**
 * Moda dupleksing atau karakteristik kanal pita frekuensi.
 */
export type DuplexMode = 'FDD' | 'TDD' | 'Simplex / Broadcast' | 'Unpaired';

/**
 * Sub-rentang frekuensi (misalnya Uplink atau Downlink pada pita FDD) dalam MHz.
 */
export interface FrequencySubRange {
  minMHz: number;
  maxMHz: number;
}

/**
 * Entitas satu pita frekuensi radio terkurasi pada spectrum-id.
 */
export interface SpectrumBand {
  id: string;
  name: string;
  shortLabel: string;
  region: SpectrumRegion;
  minMHz: number;
  maxMHz: number;
  bandwidthMHz: number;
  duplexMode: DuplexMode;
  uplink?: FrequencySubRange;
  downlink?: FrequencySubRange;
  category: ServiceCategory;
  licenseType: LicenseType;
  allocationStatus: AllocationStatus;
  band3gpp?: string;
  is5gPriorityIndonesia?: boolean;
  typicalUses: readonly string[];
  indonesiaContext: string;
  regulationRef: string;
}

/**
 * Hasil perhitungan parameter propagasi dasar RF untuk satu frekuensi & jarak.
 */
export interface RfCalculationResult {
  frequencyMHz: number;
  distanceKm: number;
  wavelengthMeters: number;
  wavelengthCm: number;
  fsplDb: number;
  relativeRangeLabel: string;
}

/**
 * Satu titik data untuk grafik kurva Free-Space Path Loss (Recharts).
 */
export interface FsplCurvePoint {
  distanceKm: number;
  fsplDb: number;
}

/**
 * Metadata tampilan (label & warna) untuk setiap kategori dinas radio.
 */
export interface ServiceCategoryMeta {
  id: ServiceCategory;
  label: string;
  shortLabel: string;
  hex: string;
  badgeClass: string;
  blockClass: string;
}

/**
 * Metadata tampilan untuk setiap skema perizinan.
 */
export interface LicenseTypeMeta {
  id: LicenseType;
  label: string;
  shortLabel: string;
  description: string;
}
