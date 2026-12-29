import type { DeviceRecord, SourceProvenance } from '../types/spectrum';

const VERIFIED_DATE = '2026-12-30';

const OEM_SPEC_PARTIAL_PROVENANCE: SourceProvenance = {
  status: 'PARTIALLY_VERIFIED',
  sourceOrg: 'Lembar Spesifikasi Resmi Pabrikan (Ringkasan Publik)',
  documentTitle: 'Datasheet & Spesifikasi Nirkabel Publik Pabrikan',
  lastVerifiedDate: VERIFIED_DATE,
  notes:
    'Dukungan pita bergantung varian SKU regional dan pembaruan firmware; nomor sertifikat DJID/SDPPI tidak dicantumkan tanpa pemeriksaan registri resmi.',
};

const OEM_RF_MODULE_PROVENANCE: SourceProvenance = {
  status: 'VERIFIED',
  sourceOrg: 'Dokumentasi Pabrikan Semikonduktor / Modul RF',
  documentTitle: 'Datasheet Resmi Chipset & Modul RF Global',
  lastVerifiedDate: VERIFIED_DATE,
  notes:
    'Kepatuhan daya pancar (EIRP) dan sertifikasi lokal Indonesia tetap wajib mengacu aturan Izin Kelas / DJID-SDPPI.',
};

/**
 * Curated catalog of 13 real wireless devices, routers, IoT/LoRa modules, and
 * cellular modem chipsets mapped strictly to valid SPECTRUM_BANDS IDs.
 * No DJID/SDPPI certificate numbers are invented.
 */
export const DEVICE_CATALOG: readonly DeviceRecord[] = [
  // Smartphones (3)
  {
    id: 'dev-samsung-s25',
    brand: 'Samsung',
    model: 'Galaxy S25',
    category: 'smartphone',
    supportedBandIds: [
      'cell-n28-700',
      'cell-n5-850',
      'cell-n8-900',
      'cell-n3-1800',
      'cell-n1-2100',
      'cell-n40-2300',
      'cell-n41-2600',
      'wifi-2g4',
      'wifi-5g-unii1-2a',
      'wifi-5g-5800',
      'wifi-6e-6ghz',
    ],
    wirelessStandards: ['5G SA/NSA', '4G LTE', 'Wi-Fi 7 (802.11be)', 'BT 5.4'],
    certificationNote:
      'Nomor sertifikat DJID/SDPPI tidak dicantumkan; periksa registri sertifikasi Komdigi untuk SKU Indonesia (dukungan mmWave n258 bergantung wilayah).',
    releaseYear: 2025,
    provenance: OEM_SPEC_PARTIAL_PROVENANCE,
  },
  {
    id: 'dev-iphone-16',
    brand: 'Apple',
    model: 'iPhone 16',
    category: 'smartphone',
    supportedBandIds: [
      'cell-n28-700',
      'cell-n5-850',
      'cell-n8-900',
      'cell-n3-1800',
      'cell-n1-2100',
      'cell-n40-2300',
      'cell-n41-2600',
      'wifi-2g4',
      'wifi-5g-unii1-2a',
      'wifi-5g-5800',
      'wifi-6e-6ghz',
    ],
    wirelessStandards: ['5G NR Sub-6', '4G LTE', 'Wi-Fi 7 (802.11be)', 'BT 5.3'],
    certificationNote:
      'Varian resmi Indonesia hanya mendukung Sub-6 GHz (bukan mmWave n258 AS). Verifikasi status DJID/SDPPI per nomor model di situs Komdigi.',
    releaseYear: 2024,
    provenance: OEM_SPEC_PARTIAL_PROVENANCE,
  },
  {
    id: 'dev-xiaomi-14t',
    brand: 'Xiaomi',
    model: '14T',
    category: 'smartphone',
    supportedBandIds: [
      'cell-n28-700',
      'cell-n5-850',
      'cell-n8-900',
      'cell-n3-1800',
      'cell-n1-2100',
      'cell-n40-2300',
      'cell-n41-2600',
      'wifi-2g4',
      'wifi-5g-unii1-2a',
      'wifi-5g-5800',
      'wifi-6e-6ghz',
    ],
    wirelessStandards: ['5G SA/NSA', '4G LTE', 'Wi-Fi 6E (802.11ax)', 'BT 5.4'],
    certificationNote:
      'Nomor sertifikat DJID/SDPPI belum diverifikasi dari registri primer; cek kode model resmi pasar Indonesia.',
    releaseYear: 2024,
    provenance: OEM_SPEC_PARTIAL_PROVENANCE,
  },

  // Routers / Wi-Fi Access Points (4)
  {
    id: 'dev-unifi-u7-pro',
    brand: 'Ubiquiti',
    model: 'UniFi U7 Pro',
    category: 'wifi-router',
    supportedBandIds: [
      'wifi-2g4',
      'wifi-5g-unii1-2a',
      'wifi-5g-5800',
      'wifi-6e-6ghz',
    ],
    wirelessStandards: ['Wi-Fi 7 (802.11be)', 'Tri-Band 2,4/5/6 GHz', '2x2 MIMO'],
    certificationNote:
      'Pengoperasian kanal 6 GHz dan batas daya indoor di Indonesia wajib mengikuti pengaturan negara serta Kepmenkomdigi No. 12 Tahun 2025.',
    releaseYear: 2024,
    provenance: OEM_SPEC_PARTIAL_PROVENANCE,
  },
  {
    id: 'dev-mikrotik-hap-ax3',
    brand: 'MikroTik',
    model: 'hAP ax3',
    category: 'wifi-router',
    supportedBandIds: ['wifi-2g4', 'wifi-5g-unii1-2a', 'wifi-5g-5800'],
    wirelessStandards: ['Wi-Fi 6 (802.11ax)', 'Dual-Band 2,4/5 GHz', '2x2 MIMO'],
    certificationNote:
      'Pengaturan domain regulasi Indonesia wajib diaktifkan agar kanal dan EIRP tidak melampaui ketentuan Izin Kelas.',
    releaseYear: 2022,
    provenance: OEM_SPEC_PARTIAL_PROVENANCE,
  },
  {
    id: 'dev-tplink-deco-xe75',
    brand: 'TP-Link',
    model: 'Deco XE75',
    category: 'wifi-router',
    supportedBandIds: [
      'wifi-2g4',
      'wifi-5g-unii1-2a',
      'wifi-5g-5800',
      'wifi-6e-6ghz',
    ],
    wirelessStandards: ['Wi-Fi 6E (AXE5400)', 'Tri-Band 2,4/5/6 GHz'],
    certificationNote:
      'Ketersediaan kanal 6 GHz aktif mengikuti revisi firmware region Indonesia dan ketentuan LPI/VLP DJID-SDPPI.',
    releaseYear: 2022,
    provenance: OEM_SPEC_PARTIAL_PROVENANCE,
  },
  {
    id: 'dev-ubiquiti-litebeam-5ac',
    brand: 'Ubiquiti',
    model: 'LiteBeam 5AC',
    category: 'wifi-router',
    supportedBandIds: ['wifi-5g-unii1-2a', 'wifi-5g-5800'],
    wirelessStandards: ['airMAX ac (802.11ac-based)', 'PtP / PtMP 5 GHz'],
    certificationNote:
      'Untuk pemakaian luar ruangan di Indonesia, hindari segmen indoor-only 5150-5350 MHz dan batasi EIRP outdoor sesuai Kepmenkomdigi No. 12 Tahun 2025.',
    releaseYear: 2017,
    provenance: OEM_SPEC_PARTIAL_PROVENANCE,
  },

  // IoT / LoRa / Cellular Modules (4)
  {
    id: 'dev-espressif-esp32-c6',
    brand: 'Espressif',
    model: 'ESP32-C6',
    category: 'iot-module',
    supportedBandIds: ['wifi-2g4'],
    wirelessStandards: [
      'Wi-Fi 6 (802.11ax 2,4 GHz)',
      'Bluetooth 5 (LE)',
      'IEEE 802.15.4 (Zigbee / Thread)',
    ],
    certificationNote:
      'Modul pengembangan/integrasi; produk komersial akhir wajib memenuhi sertifikasi DJID-SDPPI untuk pita Izin Kelas 2,4 GHz.',
    releaseYear: 2023,
    provenance: OEM_RF_MODULE_PROVENANCE,
  },
  {
    id: 'dev-semtech-sx1262',
    brand: 'Semtech',
    model: 'SX1262 (LoRa Transceiver)',
    category: 'iot-module',
    supportedBandIds: ['iot-lora-920'],
    wirelessStandards: ['LoRa', '(G)FSK', 'LoRaWAN AS923-2'],
    maxEirpDbm: 22,
    certificationNote:
      'Chipset mentah (daya TX maks +22 dBm). Saat dipakai di Indonesia (920-923 MHz), end node wajib dibatasi <= 100 mW (20 dBm) EIRP dan duty cycle <= 1%.',
    releaseYear: 2018,
    provenance: OEM_RF_MODULE_PROVENANCE,
  },
  {
    id: 'dev-hoperf-rfm95w',
    brand: 'HopeRF',
    model: 'RFM95W (SX1276, varian 868/915 MHz)',
    category: 'iot-module',
    supportedBandIds: ['iot-lora-920'],
    wirelessStandards: ['LoRa', 'FSK / OOK', 'LoRaWAN AS923-2'],
    maxEirpDbm: 20,
    certificationNote:
      'Daya TX modul maks +20 dBm (100 mW). Pastikan matching network sesuai rentang 920-923 MHz dan tambah gain antena sesuai batas Izin Kelas.',
    releaseYear: 2015,
    provenance: OEM_RF_MODULE_PROVENANCE,
  },
  {
    id: 'dev-quectel-rg520n-eu',
    brand: 'Quectel',
    model: 'RG520N-EU',
    category: 'iot-module',
    supportedBandIds: [
      'cell-n28-700',
      'cell-n5-850',
      'cell-n8-900',
      'cell-n3-1800',
      'cell-n1-2100',
      'cell-n40-2300',
      'cell-n41-2600',
    ],
    wirelessStandards: ['5G NR Sub-6 (Rel. 16)', '4G LTE FDD/TDD', 'WCDMA'],
    certificationNote:
      'Modul industri LGA (EMEA/APAC); perangkat router/CPE yang mengintegrasikannya wajib uji tipe DJID-SDPPI sebelum edar komersial di Indonesia.',
    releaseYear: 2022,
    provenance: OEM_SPEC_PARTIAL_PROVENANCE,
  },

  // Cellular Chipsets / Modems (2)
  {
    id: 'dev-qualcomm-x75',
    brand: 'Qualcomm',
    model: 'Snapdragon X75 5G Modem-RF',
    category: 'chipset-modem',
    supportedBandIds: [
      'cell-n28-700',
      'cell-n5-850',
      'cell-n8-900',
      'cell-n3-1800',
      'cell-n1-2100',
      'cell-n40-2300',
      'cell-n41-2600',
      'cell-n258-26ghz',
    ],
    wirelessStandards: [
      '5G NR Rel. 17/18 (Sub-6 + mmWave)',
      '5CC Sub-6 CA',
      '4G LTE',
    ],
    certificationNote:
      'Platform modem global; pita yang aktif pada perangkat akhir ditentukan oleh RF front-end dan sertifikasi DJID-SDPPI pabrikan ponsel/CPE.',
    releaseYear: 2023,
    provenance: OEM_RF_MODULE_PROVENANCE,
  },
  {
    id: 'dev-mediatek-t830',
    brand: 'MediaTek',
    model: 'T830 (M80) 5G FWA Platform',
    category: 'chipset-modem',
    supportedBandIds: [
      'cell-n28-700',
      'cell-n5-850',
      'cell-n8-900',
      'cell-n3-1800',
      'cell-n1-2100',
      'cell-n40-2300',
      'cell-n41-2600',
    ],
    wirelessStandards: [
      '5G NR Sub-6 (Rel. 16)',
      '4CC-CA FDD/TDD',
      '4G LTE Cat 19',
    ],
    certificationNote:
      'SoC khusus FWA/CPE Sub-6 GHz (tanpa mmWave); sertifikasi perangkat akhir tetap mengikuti uji tipe DJID-SDPPI di Indonesia.',
    releaseYear: 2022,
    provenance: OEM_RF_MODULE_PROVENANCE,
  },
];
