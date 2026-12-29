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
 * Workspace aktif pada App Shell v3 (sinkron dengan query param ?view=).
 */
export type WorkspaceView = 'spectrum' | 'planner' | 'compare' | 'intelligence';

/**
 * Status verifikasi sumber data untuk disiplin provenance GTRID-Lite.
 */
export type VerificationStatus =
  | 'VERIFIED'
  | 'PARTIALLY_VERIFIED'
  | 'UNVERIFIED'
  | 'HISTORICAL';

/**
 * Metadata asal sumber resmi untuk setiap pita, operator, dan perangkat.
 */
export interface SourceProvenance {
  status: VerificationStatus;
  sourceOrg: string;
  documentTitle: string;
  sourceUrl?: string;
  lastVerifiedDate: string;
  notes?: string;
}

/**
 * Spesifikasi batas daya pancar / EIRP regulasi (terutama pita Izin Kelas).
 */
export interface EirpLimitSpec {
  maxEirpDbm: number;
  maxTxPowerDbm?: number;
  indoorOnly?: boolean;
  notes: string;
  regulationRef: string;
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
  eirpLimit?: EirpLimitSpec;
  officialDocUrl?: string;
  provenance?: SourceProvenance;
}

/**
 * Entitas operator telekomunikasi (memisahkan merek komersial dan entitas hukum).
 */
export interface TelecomOperator {
  id: string;
  brandName: string;
  legalEntityName: string;
  parentGroup?: string;
  formerNames?: readonly string[];
  websiteUrl?: string;
  notes?: string;
  provenance: SourceProvenance;
}

/**
 * Catatan kepemilikan atau hak guna pita spektrum oleh operator.
 */
export interface OperatorSpectrumHolding {
  id: string;
  operatorId: string;
  bandId: string;
  allocatedBandwidthMHz: number | null;
  technologies: readonly ('2G' | '3G' | '4G' | '5G')[];
  licenseType: LicenseType;
  status: 'ACTIVE' | 'TRANSITION' | 'HISTORICAL';
  notes?: string;
  provenance: SourceProvenance;
}

/**
 * Kategori perangkat, router, modul IoT, dan chipset pada katalog GTRID-Lite.
 */
export type DeviceCategory =
  | 'smartphone'
  | 'wifi-router'
  | 'iot-module'
  | 'chipset-modem';

/**
 * Entitas perangkat/chipset terkurasi beserta pita frekuensi yang didukung.
 */
export interface DeviceRecord {
  id: string;
  brand: string;
  model: string;
  category: DeviceCategory;
  supportedBandIds: readonly string[];
  wirelessStandards: readonly string[];
  maxEirpDbm?: number;
  certificationNote?: string;
  releaseYear?: number;
  provenance: SourceProvenance;
}

/**
 * Titik koordinat geografis pada peta link planning.
 */
export interface GeoPoint {
  lat: number;
  lon: number;
  label?: string;
  elevationM?: number;
}

/**
 * Sampel profil elevasi tanah sepanjang lintasan Tx ke Rx.
 */
export interface TerrainSample {
  distanceKm: number;
  lat: number;
  lon: number;
  groundElevationM: number;
}

/**
 * Penghalang manual pada lintasan (gedung, menara, atau pepohonan).
 */
export interface ManualObstacle {
  id: string;
  name: string;
  distanceKm: number;
  heightM: number;
}

/**
 * Snapshot cuaca live atau manual di titik tengah lintasan.
 */
export interface LiveWeatherData {
  fetchedAt: string;
  rainRateMmHr: number;
  precipitationMm: number;
  temperatureC: number;
  relativeHumidityPct: number;
  source: 'open-meteo' | 'manual';
}

/**
 * Preset kondisi curah hujan untuk perhitungan rain attenuation.
 */
export type RainConditionPreset = 'clear' | 'moderate' | 'tropical-heavy' | 'live';

/**
 * Status konektivitas API geospasial / cuaca publik (Open-Meteo).
 */
export type GeoApiStatus = 'idle' | 'loading' | 'live' | 'offline';

/**
 * Input lengkap untuk kalkulasi Full RF Link Budget v3.
 */
export interface LinkBudgetInput {
  txPoint: GeoPoint;
  rxPoint: GeoPoint;
  bandId: string;
  freqMHz: number;
  txPowerDbm: number;
  txAntennaGainDbi: number;
  rxAntennaGainDbi: number;
  txCableLossDb: number;
  rxCableLossDb: number;
  bandwidthMHz: number;
  rxSensitivityDbm: number;
  txTowerHeightM: number;
  rxTowerHeightM: number;
  rainRateMmHr: number;
  kFactor?: number;
  noiseFigureDb?: number;
}

/**
 * Hasil validasi kepatuhan EIRP terhadap batas regulasi pita Izin Kelas.
 */
export interface EirpComplianceResult {
  hasLimit: boolean;
  eirpDbm: number;
  maxEirpDbm: number | null;
  isCompliant: boolean;
  marginDb: number | null;
  message: string;
}

/**
 * Status kualitas tautan RF berdasarkan Fade Margin.
 */
export type LinkQualityStatus = 'EXCELLENT' | 'GOOD' | 'MARGINAL' | 'NO_LINK';

/**
 * Output lengkap dari Full RF Link Budget Engine.
 */
export interface LinkBudgetResult {
  distanceKm: number;
  azimuthTxToRxDeg: number;
  azimuthRxToTxDeg: number;
  elevationAngleDeg: number;
  eirpDbm: number;
  wavelengthMeters: number;
  fsplDb: number;
  diffractionLossDb: number;
  rainLossDb: number;
  totalPathLossDb: number;
  rslDbm: number;
  fadeMarginDb: number;
  thermalNoiseDbm: number;
  snrDb: number;
  shannonCapacityMbps: number;
  minFresnelClearancePct: number;
  status: LinkQualityStatus;
  eirpCompliance: EirpComplianceResult;
}

/**
 * Hasil rekomendasi tinggi menara minimum agar 60% Zona Fresnel ke-1 bebas hambatan.
 */
export interface TowerOptimizationResult {
  txTowerHeightM: number;
  rxTowerHeightM: number;
  clearancePct: number;
  criticalDistanceKm: number | null;
  alreadyClear: boolean;
  notes: string;
}

/**
 * Preset skenario link planning khas Indonesia yang bisa dimuat dalam 1 klik.
 */
export interface PresetScenario {
  id: string;
  title: string;
  description: string;
  bandId: string;
  txPoint: GeoPoint;
  rxPoint: GeoPoint;
  txTowerHeightM: number;
  rxTowerHeightM: number;
  txPowerDbm: number;
  txAntennaGainDbi: number;
  rxAntennaGainDbi: number;
  txCableLossDb: number;
  rxCableLossDb: number;
  bandwidthMHz: number;
  rxSensitivityDbm: number;
  rainPreset: RainConditionPreset;
  rainRateMmHr: number;
  obstacles?: readonly ManualObstacle[];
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
