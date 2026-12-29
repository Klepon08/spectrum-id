import type { PresetScenario } from '../types/spectrum';

/**
 * Curated 1-click Indonesian RF link planning preset scenarios.
 * Coordinates use real Lampung reference landmarks (Unila, Gunung Betung,
 * ITERA, Gedong Tataan, Bandar Lampung center, and Sukarame).
 */
export const PRESET_SCENARIOS: readonly PresetScenario[] = [
  {
    id: 'preset-unila-betung-mw7',
    title: 'Backhaul Unila ke Gunung Betung (MW 7 GHz)',
    description:
      'Tautan microwave point-to-point default dari kampus Universitas Lampung ke punggung Gunung Betung (~12,1 km) untuk memperlihatkan kontur perbukitan dan clearance Zona Fresnel secara nyata.',
    bandId: 'mw-backhaul-7ghz',
    txPoint: {
      lat: -5.36451,
      lon: 105.24344,
      label: 'Kampus Unila, Bandar Lampung',
    },
    rxPoint: {
      lat: -5.42922,
      lon: 105.15538,
      label: 'Punggung Gunung Betung, Pesawaran',
    },
    txTowerHeightM: 32,
    rxTowerHeightM: 25,
    txPowerDbm: 20,
    txAntennaGainDbi: 34,
    rxAntennaGainDbi: 34,
    txCableLossDb: 1.5,
    rxCableLossDb: 1.5,
    bandwidthMHz: 28,
    rxSensitivityDbm: -74,
    rainPreset: 'clear',
    rainRateMmHr: 0,
  },
  {
    id: 'preset-unila-itera-wifi58',
    title: 'Wi-Fi 5,8 GHz Unila ke ITERA (Uji Batas EIRP)',
    description:
      'Tautan outdoor Izin Kelas jarak menengah (~7,9 km) antara kampus Unila dan ITERA. Setelan daya awal sengaja menghasilkan EIRP 39 dBm untuk menguji peringatan batas 36 dBm Kepmenkomdigi No. 12 Tahun 2025.',
    bandId: 'wifi-5g-5800',
    txPoint: {
      lat: -5.36451,
      lon: 105.24344,
      label: 'Lab Telekomunikasi Unila, Gedong Meneng',
    },
    rxPoint: {
      lat: -5.35826,
      lon: 105.31485,
      label: 'Kampus ITERA, Way Hui',
    },
    txTowerHeightM: 24,
    rxTowerHeightM: 24,
    txPowerDbm: 20,
    txAntennaGainDbi: 21,
    rxAntennaGainDbi: 21,
    txCableLossDb: 2,
    rxCableLossDb: 2,
    bandwidthMHz: 20,
    rxSensitivityDbm: -80,
    rainPreset: 'moderate',
    rainRateMmHr: 12,
    obstacles: [
      {
        id: 'obs-koridor-bypass',
        name: 'Pepohonan / Gedung Koridor By Pass',
        distanceKm: 3.8,
        heightM: 18,
      },
    ],
  },
  {
    id: 'preset-unila-pesawaran-lora',
    title: 'LoRaWAN 920-923 MHz Unila ke Gedong Tataan',
    description:
      'Skenario telemetri IoT LPWAN (AS923-2) jarak jauh (~16,5 km) dari gateway kampus Unila menuju area pedesaan/perkebunan Gedong Tataan, Pesawaran, patuh batas EIRP gateway <= 26 dBm (400 mW).',
    bandId: 'iot-lora-920',
    txPoint: {
      lat: -5.36451,
      lon: 105.24344,
      label: 'Gateway IoT Unila, Bandar Lampung',
    },
    rxPoint: {
      lat: -5.3827,
      lon: 105.0955,
      label: 'Area Perkebunan Gedong Tataan, Pesawaran',
    },
    txTowerHeightM: 22,
    rxTowerHeightM: 10,
    txPowerDbm: 20,
    txAntennaGainDbi: 6,
    rxAntennaGainDbi: 3,
    txCableLossDb: 1,
    rxCableLossDb: 1,
    bandwidthMHz: 0.125,
    rxSensitivityDbm: -130,
    rainPreset: 'clear',
    rainRateMmHr: 0,
  },
  {
    id: 'preset-balam-mw15-rain',
    title: 'Backhaul 15 GHz Perkotaan (Hujan Deras Tropis)',
    description:
      'Tautan microwave backhaul antar-menara di Bandar Lampung (~7,3 km) menuju Sukarame dengan curah hujan deras tropis 65 mm/jam untuk menguji dampak rain attenuation terhadap fade margin.',
    bandId: 'mw-backhaul-15ghz',
    txPoint: {
      lat: -5.42917,
      lon: 105.261,
      label: 'Menara Pusat Kota Bandar Lampung',
    },
    rxPoint: {
      lat: -5.385,
      lon: 105.31,
      label: 'Menara Sukarame, Bandar Lampung',
    },
    txTowerHeightM: 42,
    rxTowerHeightM: 38,
    txPowerDbm: 18,
    txAntennaGainDbi: 38,
    rxAntennaGainDbi: 38,
    txCableLossDb: 1.5,
    rxCableLossDb: 1.5,
    bandwidthMHz: 56,
    rxSensitivityDbm: -70,
    rainPreset: 'tropical-heavy',
    rainRateMmHr: 65,
    obstacles: [
      {
        id: 'obs-urban-balam',
        name: 'Bangunan Tinggi Koridor Kota',
        distanceKm: 3.2,
        heightM: 28,
      },
    ],
  },
];
