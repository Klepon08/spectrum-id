import type {
  OperatorSpectrumHolding,
  SourceProvenance,
  TelecomOperator,
} from '../types/spectrum';

const VERIFIED_DATE = '2026-12-30';

const OPERATOR_ENTITY_PROVENANCE: SourceProvenance = {
  status: 'VERIFIED',
  sourceOrg: 'Kementerian Komdigi RI / Pengumuman Resmi Korporasi',
  documentTitle: 'Struktur Hukum Penyelenggara Jaringan Seluler Indonesia (2025-2026)',
  lastVerifiedDate: VERIFIED_DATE,
};

const HISTORICAL_MERGER_PROVENANCE: SourceProvenance = {
  status: 'HISTORICAL',
  sourceOrg: 'Arsip Konsolidasi Industri Telekomunikasi Indonesia',
  documentTitle: 'Riwayat Penggabungan Usaha IOH (2022) & XLSmart (2025)',
  lastVerifiedDate: VERIFIED_DATE,
  notes:
    'Dipertahankan sebagai referensi historis pra-merger; hak guna aktif mengikuti entitas hasil konsolidasi.',
};

const HOLDING_PARTIAL_PROVENANCE: SourceProvenance = {
  status: 'PARTIALLY_VERIFIED',
  sourceOrg: 'Publikasi Publik Operator & Kementerian Komdigi RI',
  documentTitle: 'Laporan Industri Spektrum Seluler Indonesia 2025-2026',
  lastVerifiedDate: VERIFIED_DATE,
  notes:
    'Keberadaan pita terkonfirmasi dari publikasi industri, tetapi lebar pita blok spesifik per SK belum diverifikasi langsung pada dokumen primer (ditandai null).',
};

const HOLDING_AUCTION_2026_PROVENANCE: SourceProvenance = {
  status: 'PARTIALLY_VERIFIED',
  sourceOrg: 'Pemberitaan Resmi Seleksi Pita Komdigi 2026',
  documentTitle: 'Hasil Seleksi Pita 700 MHz & 2,6 GHz Indonesia (Status Transisi)',
  lastVerifiedDate: VERIFIED_DATE,
  notes:
    'Status penetapan/transisi mengikuti ringkasan publik 2026; lebar blok akhir dan nomor SK penetapan wajib dirujuk langsung ke rilis resmi Komdigi.',
};

/**
 * Curated Indonesian mobile operators separating commercial brands from legal
 * license-holding entities, plus historical pre-merger entities.
 */
export const TELECOM_OPERATORS: readonly TelecomOperator[] = [
  {
    id: 'telkomsel',
    brandName: 'Telkomsel',
    legalEntityName: 'PT Telekomunikasi Selular',
    parentGroup: 'Telkom Indonesia / Singtel',
    websiteUrl: 'https://www.telkomsel.com',
    notes:
      'Operator seluler dengan cakupan nasional terbesar; mengoperasikan layanan 4G LTE serta ekspansi 5G komersial.',
    provenance: OPERATOR_ENTITY_PROVENANCE,
  },
  {
    id: 'ioh',
    brandName: 'Indosat Ooredoo Hutchison',
    legalEntityName: 'PT Indosat Tbk',
    parentGroup: 'Ooredoo Hutchison Asia',
    formerNames: ['PT Indosat Ooredoo', 'PT Hutchison 3 Indonesia (Tri)'],
    websiteUrl: 'https://ioh.co.id',
    notes:
      'Entitas hasil penggabungan usaha Indosat Ooredoo dan Hutchison 3 Indonesia yang beroperasi efektif sejak Januari 2022.',
    provenance: OPERATOR_ENTITY_PROVENANCE,
  },
  {
    id: 'xlsmart',
    brandName: 'XLSmart',
    legalEntityName: 'PT XLSmart Telecom Sejahtera Tbk',
    parentGroup: 'Axiata Group / Sinar Mas',
    formerNames: [
      'PT XL Axiata Tbk',
      'PT Smartfren Telecom Tbk',
      'PT Smart Telecom',
    ],
    websiteUrl: 'https://www.xlsmart.co.id',
    notes:
      'Entitas hasil penggabungan usaha PT XL Axiata Tbk dan PT Smartfren Telecom Tbk (beserta PT Smart Telecom) yang mulai beroperasi pada April 2025.',
    provenance: OPERATOR_ENTITY_PROVENANCE,
  },
  {
    id: 'xl-axiata-hist',
    brandName: 'XL Axiata (Pra-Merger)',
    legalEntityName: 'PT XL Axiata Tbk',
    notes:
      'Entitas historis sebelum penggabungan membentuk PT XLSmart Telecom Sejahtera Tbk pada April 2025.',
    provenance: HISTORICAL_MERGER_PROVENANCE,
  },
  {
    id: 'smartfren-hist',
    brandName: 'Smartfren (Pra-Merger)',
    legalEntityName: 'PT Smartfren Telecom Tbk',
    notes:
      'Entitas historis sebelum penggabungan membentuk PT XLSmart Telecom Sejahtera Tbk pada April 2025.',
    provenance: HISTORICAL_MERGER_PROVENANCE,
  },
  {
    id: 'h3i-hist',
    brandName: 'Hutchison 3 Indonesia / Tri (Pra-Merger)',
    legalEntityName: 'PT Hutchison 3 Indonesia',
    notes:
      'Entitas historis sebelum penggabungan ke dalam PT Indosat Tbk (Indosat Ooredoo Hutchison) pada Januari 2022.',
    provenance: HISTORICAL_MERGER_PROVENANCE,
  },
];

/**
 * Curated operator spectrum holdings linked strictly to valid SPECTRUM_BANDS IDs.
 * Unverified block widths are kept as null rather than guessed from conflicting
 * secondary summaries.
 */
export const OPERATOR_SPECTRUM_HOLDINGS: readonly OperatorSpectrumHolding[] = [
  // Telkomsel (PT Telekomunikasi Selular)
  {
    id: 'hold-tsel-900',
    operatorId: 'telkomsel',
    bandId: 'cell-n8-900',
    allocatedBandwidthMHz: null,
    technologies: ['2G', '4G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes:
      'Pita cakupan rendah untuk jangkauan rural dan penetrasi indoor; lebar blok SK primer ditandai null hingga verifikasi dokumen resmi.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-tsel-1800',
    operatorId: 'telkomsel',
    bandId: 'cell-n3-1800',
    allocatedBandwidthMHz: null,
    technologies: ['2G', '4G', '5G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes: 'Lapisan kapasitas utama 4G LTE nasional dan anchor 5G NSA.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-tsel-2100',
    operatorId: 'telkomsel',
    bandId: 'cell-n1-2100',
    allocatedBandwidthMHz: null,
    technologies: ['4G', '5G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes: 'Pasca-penghentian 3G dimanfaatkan penuh untuk 4G LTE dan refarming 5G n1.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-tsel-2300',
    operatorId: 'telkomsel',
    bandId: 'cell-n40-2300',
    allocatedBandwidthMHz: null,
    technologies: ['4G', '5G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes: 'Pita TDD tulang punggung peluncuran 5G komersial awal Telkomsel.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-tsel-700',
    operatorId: 'telkomsel',
    bandId: 'cell-n28-700',
    allocatedBandwidthMHz: null,
    technologies: ['4G', '5G'],
    licenseType: 'izin-pita',
    status: 'TRANSITION',
    notes:
      'Pita cakupan Digital Dividend 700 MHz (n28); lebar blok final dan status komersial penuh mengikuti SK penetapan Komdigi 2026.',
    provenance: HOLDING_AUCTION_2026_PROVENANCE,
  },
  {
    id: 'hold-tsel-2600',
    operatorId: 'telkomsel',
    bandId: 'cell-n41-2600',
    allocatedBandwidthMHz: null,
    technologies: ['5G'],
    licenseType: 'izin-pita',
    status: 'TRANSITION',
    notes:
      'Pita kapasitas TDD 2,6 GHz (n41) hasil penataan/seleksi 2026; angka blok tepat menunggu konfirmasi SK primer.',
    provenance: HOLDING_AUCTION_2026_PROVENANCE,
  },

  // Indosat Ooredoo Hutchison (PT Indosat Tbk)
  {
    id: 'hold-ioh-900',
    operatorId: 'ioh',
    bandId: 'cell-n8-900',
    allocatedBandwidthMHz: null,
    technologies: ['2G', '4G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes: 'Lapisan cakupan rendah nasional pasca-integrasi jaringan Indosat dan Tri.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-ioh-1800',
    operatorId: 'ioh',
    bandId: 'cell-n3-1800',
    allocatedBandwidthMHz: null,
    technologies: ['2G', '4G', '5G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes: 'Pita kapasitas inti 4G LTE dan anchor layanan 5G NSA IOH.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-ioh-2100',
    operatorId: 'ioh',
    bandId: 'cell-n1-2100',
    allocatedBandwidthMHz: null,
    technologies: ['4G', '5G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes: 'Refarming spektrum 2100 MHz untuk penyeimbangan kapasitas 4G dan 5G.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-ioh-700',
    operatorId: 'ioh',
    bandId: 'cell-n28-700',
    allocatedBandwidthMHz: null,
    technologies: ['4G', '5G'],
    licenseType: 'izin-pita',
    status: 'TRANSITION',
    notes:
      'Pita cakupan 700 MHz (n28) hasil seleksi Komdigi 2026; lebar blok tepat menunggu konfirmasi SK primer.',
    provenance: HOLDING_AUCTION_2026_PROVENANCE,
  },
  {
    id: 'hold-ioh-2600',
    operatorId: 'ioh',
    bandId: 'cell-n41-2600',
    allocatedBandwidthMHz: null,
    technologies: ['5G'],
    licenseType: 'izin-pita',
    status: 'TRANSITION',
    notes:
      'Pita kapasitas TDD 2,6 GHz (n41) hasil seleksi Komdigi 2026; lebar blok tepat menunggu konfirmasi SK primer.',
    provenance: HOLDING_AUCTION_2026_PROVENANCE,
  },

  // XLSmart (PT XLSmart Telecom Sejahtera Tbk)
  {
    id: 'hold-xlsmart-850',
    operatorId: 'xlsmart',
    bandId: 'cell-n5-850',
    allocatedBandwidthMHz: null,
    technologies: ['4G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes: 'Kontribusi pita rendah dari penggabungan aset eks-Smartfren.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-xlsmart-900',
    operatorId: 'xlsmart',
    bandId: 'cell-n8-900',
    allocatedBandwidthMHz: null,
    technologies: ['2G', '4G'],
    licenseType: 'izin-pita',
    status: 'TRANSITION',
    notes:
      'Aset eks-XL Axiata dengan catatan kewajiban penataan/pengembalian sebagian blok 900 MHz pasca-merger.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-xlsmart-1800',
    operatorId: 'xlsmart',
    bandId: 'cell-n3-1800',
    allocatedBandwidthMHz: null,
    technologies: ['2G', '4G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes: 'Lapisan kapasitas utama 4G LTE nasional dari aset eks-XL Axiata.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-xlsmart-2100',
    operatorId: 'xlsmart',
    bandId: 'cell-n1-2100',
    allocatedBandwidthMHz: null,
    technologies: ['4G', '5G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes: 'Pita menengah eks-XL Axiata untuk kapasitas 4G dan kesiapan 5G.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },
  {
    id: 'hold-xlsmart-2300',
    operatorId: 'xlsmart',
    bandId: 'cell-n40-2300',
    allocatedBandwidthMHz: null,
    technologies: ['4G', '5G'],
    licenseType: 'izin-pita',
    status: 'ACTIVE',
    notes: 'Pita kapasitas TDD dari penggabungan aset eks-Smartfren.',
    provenance: HOLDING_PARTIAL_PROVENANCE,
  },

  // Historical pre-merger records
  {
    id: 'hold-hist-xl-900',
    operatorId: 'xl-axiata-hist',
    bandId: 'cell-n8-900',
    allocatedBandwidthMHz: null,
    technologies: ['2G', '4G'],
    licenseType: 'izin-pita',
    status: 'HISTORICAL',
    notes: 'Hak guna historis sebelum konsolidasi ke XLSmart (April 2025).',
    provenance: HISTORICAL_MERGER_PROVENANCE,
  },
  {
    id: 'hold-hist-xl-1800',
    operatorId: 'xl-axiata-hist',
    bandId: 'cell-n3-1800',
    allocatedBandwidthMHz: null,
    technologies: ['2G', '4G'],
    licenseType: 'izin-pita',
    status: 'HISTORICAL',
    notes: 'Hak guna historis sebelum konsolidasi ke XLSmart (April 2025).',
    provenance: HISTORICAL_MERGER_PROVENANCE,
  },
  {
    id: 'hold-hist-xl-2100',
    operatorId: 'xl-axiata-hist',
    bandId: 'cell-n1-2100',
    allocatedBandwidthMHz: null,
    technologies: ['4G', '5G'],
    licenseType: 'izin-pita',
    status: 'HISTORICAL',
    notes: 'Hak guna historis sebelum konsolidasi ke XLSmart (April 2025).',
    provenance: HISTORICAL_MERGER_PROVENANCE,
  },
  {
    id: 'hold-hist-sf-850',
    operatorId: 'smartfren-hist',
    bandId: 'cell-n5-850',
    allocatedBandwidthMHz: null,
    technologies: ['4G'],
    licenseType: 'izin-pita',
    status: 'HISTORICAL',
    notes: 'Hak guna historis sebelum konsolidasi ke XLSmart (April 2025).',
    provenance: HISTORICAL_MERGER_PROVENANCE,
  },
  {
    id: 'hold-hist-sf-2300',
    operatorId: 'smartfren-hist',
    bandId: 'cell-n40-2300',
    allocatedBandwidthMHz: null,
    technologies: ['4G'],
    licenseType: 'izin-pita',
    status: 'HISTORICAL',
    notes: 'Hak guna historis sebelum konsolidasi ke XLSmart (April 2025).',
    provenance: HISTORICAL_MERGER_PROVENANCE,
  },
  {
    id: 'hold-hist-h3i-1800',
    operatorId: 'h3i-hist',
    bandId: 'cell-n3-1800',
    allocatedBandwidthMHz: null,
    technologies: ['2G', '4G'],
    licenseType: 'izin-pita',
    status: 'HISTORICAL',
    notes: 'Hak guna historis sebelum penggabungan ke IOH (Januari 2022).',
    provenance: HISTORICAL_MERGER_PROVENANCE,
  },
  {
    id: 'hold-hist-h3i-2100',
    operatorId: 'h3i-hist',
    bandId: 'cell-n1-2100',
    allocatedBandwidthMHz: null,
    technologies: ['3G', '4G'],
    licenseType: 'izin-pita',
    status: 'HISTORICAL',
    notes: 'Hak guna historis sebelum penggabungan ke IOH (Januari 2022).',
    provenance: HISTORICAL_MERGER_PROVENANCE,
  },
];
