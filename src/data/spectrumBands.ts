import type {
  LicenseType,
  LicenseTypeMeta,
  ServiceCategory,
  ServiceCategoryMeta,
  SpectrumBand,
} from '../types/spectrum';

/**
 * Display metadata for each radio service category using theme tokens from src/index.css.
 */
export const SERVICE_CATEGORY_META: Record<
  ServiceCategory,
  ServiceCategoryMeta
> = {
  cellular: {
    id: 'cellular',
    label: 'Seluler (4G/5G)',
    shortLabel: 'Seluler',
    hex: '#0284c7',
    badgeClass:
      'bg-cat-cellular-soft text-cat-cellular border border-cat-cellular-border',
    blockClass:
      'bg-cat-cellular-soft/80 border-cat-cellular-border text-ink hover:bg-cat-cellular-soft',
  },
  'class-license': {
    id: 'class-license',
    label: 'Izin Kelas (Wi-Fi / IoT / ISM)',
    shortLabel: 'Izin Kelas',
    hex: '#059669',
    badgeClass: 'bg-cat-iot-soft text-cat-iot border border-cat-iot-border',
    blockClass:
      'bg-cat-iot-soft/80 border-cat-iot-border text-ink hover:bg-cat-iot-soft',
  },
  broadcast: {
    id: 'broadcast',
    label: 'Penyiaran (FM / TV Digital)',
    shortLabel: 'Penyiaran',
    hex: '#d97706',
    badgeClass:
      'bg-cat-broadcast-soft text-cat-broadcast border border-cat-broadcast-border',
    blockClass:
      'bg-cat-broadcast-soft/80 border-cat-broadcast-border text-ink hover:bg-cat-broadcast-soft',
  },
  satellite: {
    id: 'satellite',
    label: 'Satelit (C / Ku / Ka-Band)',
    shortLabel: 'Satelit',
    hex: '#7c3aed',
    badgeClass:
      'bg-cat-satellite-soft text-cat-satellite border border-cat-satellite-border',
    blockClass:
      'bg-cat-satellite-soft/80 border-cat-satellite-border text-ink hover:bg-cat-satellite-soft',
  },
  'aviation-maritime': {
    id: 'aviation-maritime',
    label: 'Penerbangan / Maritim',
    shortLabel: 'Aviasi & Maritim',
    hex: '#dc2626',
    badgeClass:
      'bg-cat-aviation-soft text-cat-aviation border border-cat-aviation-border',
    blockClass:
      'bg-cat-aviation-soft/80 border-cat-aviation-border text-ink hover:bg-cat-aviation-soft',
  },
};

/**
 * Display metadata for each Indonesian spectrum licensing scheme.
 */
export const LICENSE_TYPE_META: Record<LicenseType, LicenseTypeMeta> = {
  'izin-pita': {
    id: 'izin-pita',
    label: 'Izin Pita Frekuensi Radio (IPFR)',
    shortLabel: 'Izin Pita',
    description:
      'Hak penggunaan pita frekuensi secara eksklusif pada wilayah tertentu, umumnya untuk jaringan seluler publik melalui seleksi/lelang.',
  },
  isr: {
    id: 'isr',
    label: 'Izin Stasiun Radio (ISR)',
    shortLabel: 'ISR',
    description:
      'Izin per perangkat/stasiun radio pada kanal tertentu, seperti penyiaran, komunikasi satelit, penerbangan, dan maritim.',
  },
  'izin-kelas': {
    id: 'izin-kelas',
    label: 'Izin Kelas',
    shortLabel: 'Izin Kelas',
    description:
      'Penggunaan bersama tanpa izin stasiun individual selama perangkat tersertifikasi dan memenuhi batas daya (tanpa proteksi interferensi).',
  },
};

/**
 * Curated Indonesian radio frequency bands (23 bands), sorted ascending by minMHz.
 * References: Permenkomdigi No. 8 Tahun 2026 (TASFRI 2026, ITU RR 2024) and
 * official 2026 Ministry of Communication and Digital Affairs (Komdigi) releases.
 */
export const SPECTRUM_BANDS: readonly SpectrumBand[] = [
  {
    id: 'fm-broadcast',
    name: 'Radio Siaran FM',
    shortLabel: 'FM Broadcast',
    region: 'VHF',
    minMHz: 87.5,
    maxMHz: 108,
    bandwidthMHz: 20.5,
    duplexMode: 'Simplex / Broadcast',
    category: 'broadcast',
    licenseType: 'isr',
    allocationStatus: 'Primer',
    typicalUses: [
      'Penyiaran radio audio analog FM (lebar kanal 200 kHz)',
      'Radio publik, swasta, dan komunitas',
      'Layanan RDS (Radio Data System) informasi lalu lintas/program',
    ],
    indonesiaContext:
      'Pita VHF Band II tetap menjadi tulang punggung penyiaran radio terrestrial nasional di Indonesia. Pengaturan spasi kanal dan daya pancar diatur melalui ISR guna mencegah interferensi lintas wilayah dan melindungi pita navigasi penerbangan di atas 108 MHz.',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
  {
    id: 'vhf-aviation',
    name: 'VHF Aeronautical Voice / ATC',
    shortLabel: 'VHF ATC',
    region: 'VHF',
    minMHz: 118,
    maxMHz: 137,
    bandwidthMHz: 19,
    duplexMode: 'Simplex / Broadcast',
    category: 'aviation-maritime',
    licenseType: 'isr',
    allocationStatus: 'Primer',
    typicalUses: [
      'Komunikasi suara AM antara pilot dan Air Traffic Control (ATC)',
      'Frekuensi darurat penerbangan internasional 121,5 MHz',
      'Informasi cuaca/bandara otomatis (ATIS) dan koordinasi apron',
    ],
    indonesiaContext:
      'Dinas bergerak penerbangan (R) eksklusif yang sangat dilindungi di Indonesia sebagai negara kepulauan dengan koridor penerbangan padat (FIR Jakarta & Makassar). Penggunaan perangkat tak berizin pada pita ini berisiko langsung terhadap keselamatan penerbangan.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (Annex 10 ICAO / ITU RR 2024)',
  },
  {
    id: 'vhf-maritime',
    name: 'VHF Maritime Mobile (Kanal 16)',
    shortLabel: 'VHF Maritim',
    region: 'VHF',
    minMHz: 156,
    maxMHz: 174,
    bandwidthMHz: 18,
    duplexMode: 'Unpaired',
    category: 'aviation-maritime',
    licenseType: 'isr',
    allocationStatus: 'Primer',
    typicalUses: [
      'Panggilan darurat dan keselamatan laut Kanal 16 (156,8 MHz)',
      'Digital Selective Calling (DSC) Kanal 70 (156,525 MHz)',
      'Pelacakan posisi kapal AIS (161,975 & 162,025 MHz) dan operasi pelabuhan',
    ],
    indonesiaContext:
      'Krusial untuk keselamatan pelayaran di perairan Nusantara, selat strategis (Malaka, Sunda, Lombok), serta koordinasi Basarnas dan Syahbandar. Mencakup kombinasi kanal simplex dan semi-duplex kapal–pantai.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024 Apendiks 18)',
  },
  {
    id: 'dvb-t2-uhf',
    name: 'TV Digital DVB-T2 UHF',
    shortLabel: 'TV Digital UHF',
    region: 'UHF',
    minMHz: 478,
    maxMHz: 694,
    bandwidthMHz: 216,
    duplexMode: 'Simplex / Broadcast',
    category: 'broadcast',
    licenseType: 'isr',
    allocationStatus: 'Primer',
    typicalUses: [
      'Siaran televisi digital terestrial standar DVB-T2 (Kanal 22–48 UHF)',
      'Single Frequency Network (SFN) multipleksing HDTV',
      'Peringatan dini bencana nasional (Early Warning System TV digital)',
    ],
    indonesiaContext:
      'Pasca-Analog Switch-Off (ASO), penyiaran TV di Indonesia dikonsolidasikan pada 27 kanal selebar 8 MHz (478–694 MHz). Migrasi ini membebaskan spektrum Digital Dividend di atas 694 MHz untuk memperluas jaringan seluler 700 MHz.',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
  {
    id: 'cell-n28-700',
    name: '5G / 4G 700 MHz (APT700)',
    shortLabel: '700 MHz · n28',
    region: 'UHF',
    minMHz: 703,
    maxMHz: 793,
    bandwidthMHz: 70,
    duplexMode: 'FDD',
    uplink: { minMHz: 703, maxMHz: 738 },
    downlink: { minMHz: 758, maxMHz: 793 },
    category: 'cellular',
    licenseType: 'izin-pita',
    allocationStatus: 'Primer',
    band3gpp: 'n28 / B28',
    is5gPriorityIndonesia: true,
    typicalUses: [
      'Lapisan cakupan (coverage layer) 5G/4G area rural dan pinggiran kota',
      'Penetrasi sinyal dalam gedung (deep indoor coverage)',
      'Konektivitas jalan tol, kepulauan, dan IoT seluler jarak jauh',
    ],
    indonesiaContext:
      'Salah satu dari 5 pita prioritas 5G Indonesia 2026 hasil Digital Dividend pasca-ASO TV analog. Alokasi aktif FDD 2 × 35 MHz (70 MHz usable) dengan duplex gap 20 MHz pada 738–758 MHz; ideal untuk memperluas jangkauan dengan jumlah BTS lebih sedikit.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 & Rilis Komdigi 2026',
  },
  {
    id: 'cell-n5-850',
    name: 'Seluler 850 MHz',
    shortLabel: '850 MHz · n5',
    region: 'UHF',
    minMHz: 824,
    maxMHz: 894,
    bandwidthMHz: 50,
    duplexMode: 'FDD',
    uplink: { minMHz: 824, maxMHz: 849 },
    downlink: { minMHz: 869, maxMHz: 894 },
    category: 'cellular',
    licenseType: 'izin-pita',
    allocationStatus: 'Primer',
    band3gpp: 'n5 / B5',
    typicalUses: [
      'Jaringan 4G LTE low-band untuk cakupan luas',
      'Pendukung layanan suara VoLTE dan data pedesaan',
      'Kandidat refarming DSS / 5G NR low-band',
    ],
    indonesiaContext:
      'Pita low-band FDD 2 × 25 MHz (duplex gap 20 MHz pada 849–869 MHz) yang secara historis digunakan layanan seluler CDMA/LTE di Indonesia. Memerlukan koordinasi ketat dan guard band terhadap tepi bawah pita 900 MHz (E-GSM).',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
  {
    id: 'cell-n8-900',
    name: 'Seluler 900 MHz (E-GSM)',
    shortLabel: '900 MHz · n8',
    region: 'UHF',
    minMHz: 880,
    maxMHz: 960,
    bandwidthMHz: 70,
    duplexMode: 'FDD',
    uplink: { minMHz: 880, maxMHz: 915 },
    downlink: { minMHz: 925, maxMHz: 960 },
    category: 'cellular',
    licenseType: 'izin-pita',
    allocationStatus: 'Primer',
    band3gpp: 'n8 / B8',
    typicalUses: [
      'Cakupan 4G LTE nasional dan layanan legasi 2G/GSM',
      'Konektivitas NB-IoT / LTE-M untuk meter pintar dan logistik',
      'Penetrasi indoor serta cakupan koridor antar-kota',
    ],
    indonesiaContext:
      'Pita andalan jangkauan operator seluler Indonesia dengan redaman propagasi rendah (2 × 35 MHz FDD, duplex gap 10 MHz pada 915–925 MHz). Sebagian blok bawah (880–890 MHz) beririsan dengan ujung atas pita 850 MHz sehingga penataan kanal nasional diatur khusus.',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
  {
    id: 'iot-lora-920',
    name: 'LoRaWAN / SRD 920–923 MHz',
    shortLabel: 'LoRa 920–923',
    region: 'UHF',
    minMHz: 920,
    maxMHz: 923,
    bandwidthMHz: 3,
    duplexMode: 'Unpaired',
    category: 'class-license',
    licenseType: 'izin-kelas',
    allocationStatus: 'Sekunder',
    typicalUses: [
      'Sensor IoT LPWAN (LoRaWAN profil regional AS923-2)',
      'RFID UHF untuk pergudangan, logistik, dan tol/parkir',
      'Perangkat Short Range Device (SRD) telemetri pertanian & utilitas',
    ],
    indonesiaContext:
      'Beroperasi di dalam celah duplex gap pita seluler 900 MHz dengan skema Izin Kelas (tanpa proteksi interferensi dan wajib mematuhi batas daya pancar serta sertifikasi perangkat SDPPI/DJID). Populer untuk riset IoT kampus dan smart city.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 & Ketentuan Izin Kelas Komdigi',
  },
  {
    id: 'cell-n3-1800',
    name: '5G / 4G 1800 MHz',
    shortLabel: '1800 MHz · n3',
    region: 'UHF',
    minMHz: 1710,
    maxMHz: 1880,
    bandwidthMHz: 150,
    duplexMode: 'FDD',
    uplink: { minMHz: 1710, maxMHz: 1785 },
    downlink: { minMHz: 1805, maxMHz: 1880 },
    category: 'cellular',
    licenseType: 'izin-pita',
    allocationStatus: 'Primer',
    band3gpp: 'n3 / B3',
    is5gPriorityIndonesia: true,
    typicalUses: [
      'Tulang punggung kapasitas 4G LTE dan anchor 5G NSA',
      'Layanan pita lebar seluler perkotaan & sub-urban',
      'Refarming Dynamic Spectrum Sharing (DSS) ke 5G NR',
    ],
    indonesiaContext:
      'Termasuk 5 pita utama 5G Indonesia 2026 dengan lebar pita FDD terluas (2 × 75 MHz, duplex gap 20 MHz pada 1785–1805 MHz). Keseimbangan ideal antara kapasitas dan jangkauan menjadikan n3/B3 pita paling banyak diadopsi perangkat di Indonesia.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 & Rilis Komdigi 2026',
  },
  {
    id: 'cell-n1-2100',
    name: '5G / 4G 2100 MHz',
    shortLabel: '2100 MHz · n1',
    region: 'UHF',
    minMHz: 1920,
    maxMHz: 2170,
    bandwidthMHz: 120,
    duplexMode: 'FDD',
    uplink: { minMHz: 1920, maxMHz: 1980 },
    downlink: { minMHz: 2110, maxMHz: 2170 },
    category: 'cellular',
    licenseType: 'izin-pita',
    allocationStatus: 'Primer',
    band3gpp: 'n1 / B1',
    is5gPriorityIndonesia: true,
    typicalUses: [
      'Kapasitas tambahan 4G LTE & agregasi kanal (Carrier Aggregation)',
      'Migrasi penuh dari jaringan 3G yang telah dihentikan ke 4G/5G',
      'Jaringan broadband perkotaan kepadatan menengah–tinggi',
    ],
    indonesiaContext:
      'Salah satu dari 5 pita utama 5G Indonesia 2026 dengan kapasitas 2 × 60 MHz FDD (duplex gap 130 MHz pada 1980–2110 MHz). Pasca-sunset 3G, spektrum ini dioptimalkan penuh untuk LTE dan 5G NR di kawasan padat trafik.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 & Rilis Komdigi 2026',
  },
  {
    id: 'cell-n40-2300',
    name: '5G / 4G 2300 MHz',
    shortLabel: '2300 MHz · n40',
    region: 'UHF',
    minMHz: 2300,
    maxMHz: 2400,
    bandwidthMHz: 100,
    duplexMode: 'TDD',
    category: 'cellular',
    licenseType: 'izin-pita',
    allocationStatus: 'Primer',
    band3gpp: 'n40 / B40',
    is5gPriorityIndonesia: true,
    typicalUses: [
      'Jaringan 5G komersial awal & kapasitas data tinggi (TDD)',
      'Fixed Wireless Access (FWA) broadband rumah/kantor',
      'Hotspot trafik padat perkotaan & pusat bisnis',
    ],
    indonesiaContext:
      'Pita TDD pertama yang menopang peluncuran 5G komersial di Indonesia dan bagian dari 5 pita prioritas 5G 2026. Rasio waktu uplink/downlink yang fleksibel membuatnya efektif untuk trafik unduh (download-heavy) di area urban.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 & Rilis Komdigi 2026',
  },
  {
    id: 'wifi-2g4',
    name: 'Wi-Fi / ISM 2,4 GHz',
    shortLabel: 'Wi-Fi 2,4 GHz',
    region: 'UHF',
    minMHz: 2400,
    maxMHz: 2483.5,
    bandwidthMHz: 83.5,
    duplexMode: 'Unpaired',
    category: 'class-license',
    licenseType: 'izin-kelas',
    allocationStatus: 'Sekunder',
    typicalUses: [
      'WLAN / Wi-Fi (IEEE 802.11b/g/n/ax) kanal 1–13',
      'Bluetooth, Zigbee, Thread, dan ekosistem smart home',
      'Perangkat mikrokontroler IoT (ESP32, drone hobi, RC)',
    ],
    indonesiaContext:
      'Pita Izin Kelas paling padat di Indonesia dengan jangkauan indoor lebih baik daripada 5 GHz namun hanya memiliki 3 kanal non-overlapping 20 MHz (1, 6, 11). Penggunaan tidak memerlukan ISR, tetapi rentan interferensi sesama perangkat ISM.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 & Ketentuan Izin Kelas Komdigi',
  },
  {
    id: 'cell-n41-2600',
    name: '5G / 4G 2600 MHz',
    shortLabel: '2600 MHz · n41',
    region: 'UHF',
    minMHz: 2500,
    maxMHz: 2690,
    bandwidthMHz: 190,
    duplexMode: 'TDD',
    category: 'cellular',
    licenseType: 'izin-pita',
    allocationStatus: 'Primer',
    band3gpp: 'n41 / B41',
    is5gPriorityIndonesia: true,
    typicalUses: [
      'Lapisan kapasitas tinggi 5G NR (massive MIMO, lebar kanal 100 MHz)',
      'Broadband seluler kecepatan tinggi di kota besar & kawasan industri',
      'Layanan Fixed Wireless Access (FWA) kapasitas gigabit',
    ],
    indonesiaContext:
      'Pita TDD terluas (190 MHz) dalam kelompok 5 pita utama 5G Indonesia 2026. Dibandingkan pita 700 MHz (n28), redaman ruang bebasnya jauh lebih besar sehingga memerlukan kerapatan sel lebih tinggi, namun mampu menampung throughput per pengguna jauh lebih besar.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 & Rilis Komdigi 2026',
  },
  {
    id: 'sat-c-dl',
    name: 'C-Band Satelit (Downlink)',
    shortLabel: 'C-Band DL',
    region: 'SHF',
    minMHz: 3400,
    maxMHz: 4200,
    bandwidthMHz: 800,
    duplexMode: 'Unpaired',
    category: 'satellite',
    licenseType: 'isr',
    allocationStatus: 'Primer / Sekunder',
    typicalUses: [
      'Distribusi siaran televisi satelit (FTA / TV kabel) nasional',
      'Backhaul telekomunikasi pulau terpencil & perbankan (VSAT)',
      'Koeksistensi/kajian kandidat pita mid-band IMT 5G pada segmen bawah',
    ],
    indonesiaContext:
      'Sangat tahan terhadap redaman hujan tropis (rain fade) sehingga vital bagi konektivitas kepulauan Indonesia. Segmen Extended C-Band (3400–3700 MHz) menjadi fokus penataan koeksistensi antara stasiun bumi satelit dan rencana spektrum 5G mid-band.',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
  {
    id: 'wifi-5g-unii1-2a',
    name: 'Wi-Fi 5 GHz (UNII-1 / UNII-2A)',
    shortLabel: 'Wi-Fi 5 GHz',
    region: 'SHF',
    minMHz: 5150,
    maxMHz: 5350,
    bandwidthMHz: 200,
    duplexMode: 'Unpaired',
    category: 'class-license',
    licenseType: 'izin-kelas',
    allocationStatus: 'Sekunder',
    typicalUses: [
      'Wi-Fi kecepatan tinggi indoor (802.11a/n/ac/ax kanal 36–64)',
      'Jaringan kantor, kampus, dan hunian berdensitas tinggi',
      'Streaming 4K & konferensi video minim interferensi 2,4 GHz',
    ],
    indonesiaContext:
      'Pita Izin Kelas khusus indoor untuk memisahkan trafik RLAN berkecepatan tinggi dari dinas radar/satelit. Segmen 5250–5350 MHz umumnya mewajibkan fitur DFS/TPC guna melindungi sistem radar cuaca maupun penerbangan.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 & Ketentuan Izin Kelas Komdigi',
  },
  {
    id: 'wifi-5g-5800',
    name: 'Wi-Fi 5,8 GHz (UNII-3 / BWA)',
    shortLabel: 'Wi-Fi 5,8 GHz',
    region: 'SHF',
    minMHz: 5725,
    maxMHz: 5825,
    bandwidthMHz: 100,
    duplexMode: 'Unpaired',
    category: 'class-license',
    licenseType: 'izin-kelas',
    allocationStatus: 'Sekunder',
    typicalUses: [
      'Wi-Fi 5 GHz kanal atas (kanal 149–165) indoor & outdoor tertentu',
      'Tautan point-to-point / point-to-multipoint RT/RW Net & ISP lokal',
      'Kendali drone FPV dan perangkat telemetri pita lebar',
    ],
    indonesiaContext:
      'Banyak dipakai komunitas jaringan nirkabel dan ISP lokal di Indonesia sebagai akses backhaul jarak pendek dengan ketentuan batas EIRP Izin Kelas. Karena dipakai bersama tanpa proteksi interferensi, perencanaan kanal sangat menentukan kestabilan tautan.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 & Ketentuan Izin Kelas Komdigi',
  },
  {
    id: 'sat-c-ul',
    name: 'C-Band Satelit (Uplink)',
    shortLabel: 'C-Band UL',
    region: 'SHF',
    minMHz: 5850,
    maxMHz: 6425,
    bandwidthMHz: 575,
    duplexMode: 'Unpaired',
    category: 'satellite',
    licenseType: 'isr',
    allocationStatus: 'Primer',
    typicalUses: [
      'Uplink stasiun bumi (earth station) ke satelit komunikasi GEO',
      'Backhaul jaringan seluler, maritim, dan pertambangan',
      'Telekomando/feeder link satelit broadcast nasional',
    ],
    indonesiaContext:
      'Pasangan uplink dari segmen C-Band downlink yang menjadi tulang punggung komunikasi satelit domestik Indonesia. Segmen 5925–6425 MHz berbagi spektrum dengan ketentuan RLAN Wi-Fi 6E berdaya rendah di dalam ruangan.',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
  {
    id: 'wifi-6e-6ghz',
    name: 'Wi-Fi 6E / Lower 6 GHz (RLAN)',
    shortLabel: 'Wi-Fi 6 GHz',
    region: 'SHF',
    minMHz: 5925,
    maxMHz: 6425,
    bandwidthMHz: 500,
    duplexMode: 'Unpaired',
    category: 'class-license',
    licenseType: 'izin-kelas',
    allocationStatus: 'Sekunder',
    typicalUses: [
      'Wi-Fi 6E dan Wi-Fi 7 dengan kanal lebar 80 / 160 MHz',
      'Konektivitas latensi sangat rendah untuk AR/VR dan kampus digital',
      'Enterprise wireless berkapasitas tinggi di area padat',
    ],
    indonesiaContext:
      'Segmen Lower 6 GHz (500 MHz) memberikan ruang kanal bersih jauh lebih lebar dari 2,4/5 GHz untuk ekosistem RLAN generasi baru. Karena beririsan langsung dengan uplink satelit C-Band (FSS), pemanfaatannya dibatasi ketat (daya rendah/indoor) guna mencegah interferensi.',
    regulationRef:
      'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 & Ketentuan Izin Kelas Komdigi',
  },
  {
    id: 'sat-ku-dl',
    name: 'Ku-Band Satelit (Downlink)',
    shortLabel: 'Ku-Band DL',
    region: 'SHF',
    minMHz: 10950,
    maxMHz: 12750,
    bandwidthMHz: 1800,
    duplexMode: 'Unpaired',
    category: 'satellite',
    licenseType: 'isr',
    allocationStatus: 'Primer',
    typicalUses: [
      'TV satelit berlangganan Direct-to-Home (DTH) dengan antena parabola kecil',
      'Layanan broadband VSAT untuk bisnis, sekolah, dan ATM',
      'Distribusi data satelit nasional dan regional (FSS/BSS)',
    ],
    indonesiaContext:
      'Ukuran antena penerima lebih ringkas (60–120 cm) dibandingkan C-Band sehingga ekonomis untuk perumahan dan kantor cabang. Tantangan utama di iklim tropis Indonesia adalah redaman hujan lebat (rain fade) yang menuntut link margin memadai.',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
  {
    id: 'sat-ku-ul',
    name: 'Ku-Band Satelit (Uplink)',
    shortLabel: 'Ku-Band UL',
    region: 'SHF',
    minMHz: 13750,
    maxMHz: 14500,
    bandwidthMHz: 750,
    duplexMode: 'Unpaired',
    category: 'satellite',
    licenseType: 'isr',
    allocationStatus: 'Primer',
    typicalUses: [
      'Uplink stasiun VSAT komersial dan perbankan ke satelit GEO',
      'Satellite News Gathering (SNG) untuk siaran langsung lapangan',
      'Koneksi balik (return link) jaringan internet satelit',
    ],
    indonesiaContext:
      'Melengkapi layanan downlink Ku-Band FSS di Indonesia (dengan segmen utama 14,0–14,5 GHz dan perluasan 13,75–14,0 GHz). Memerlukan presisi pointing antena dan kendali daya uplink guna mencegah interferensi satelit bertetangga.',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
  {
    id: 'sat-ka-dl',
    name: 'Ka-Band Satelit (Downlink / HTS)',
    shortLabel: 'Ka-Band DL',
    region: 'SHF',
    minMHz: 17700,
    maxMHz: 21200,
    bandwidthMHz: 3500,
    duplexMode: 'Unpaired',
    category: 'satellite',
    licenseType: 'isr',
    allocationStatus: 'Primer',
    typicalUses: [
      'Satelit High-Throughput (HTS) termasuk layanan SATRIA-1',
      'Broadband fasilitas publik di daerah 3T (sekolah, puskesmas, kantor desa)',
      'Backhaul data kapasitas multi-gigabit untuk jaringan telekomunikasi',
    ],
    indonesiaContext:
      'Pita utama teknologi multi-spot beam HTS seperti SATRIA-1 (kapasitas total 150 Gbps) untuk memeratakan akses internet publik Indonesia. Lebar pita sangat besar memungkinkan efisiensi frekuensi tinggi meski lebih peka terhadap redaman hujan.',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
  {
    id: 'cell-n258-26ghz',
    name: '5G mmWave 26 GHz (Kandidat IMT)',
    shortLabel: '26 GHz · n258',
    region: 'mmWave',
    minMHz: 24250,
    maxMHz: 27500,
    bandwidthMHz: 3250,
    duplexMode: 'TDD',
    category: 'cellular',
    licenseType: 'izin-pita',
    allocationStatus: 'Primer',
    band3gpp: 'n258',
    typicalUses: [
      'Kapasitas ultra-tinggi (multi-Gbps) & latensi rendah di stadion/bandara',
      'Private 5G untuk otomasi pabrik dan kawasan industri pintar',
      'Fixed Wireless Access (FWA) jarak pendek perkotaan padat',
    ],
    indonesiaContext:
      'Dikelompokkan sebagai FR2 / mmWave oleh 3GPP (secara dekade ITU berada di perbatasan atas SHF). Memiliki bandwidth sangat lebar (3,25 GHz) namun jangkauan per sel pendek dan rentan terhalang bangunan/hujan sehingga cocok untuk hotspot terarah.',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
  {
    id: 'sat-ka-ul',
    name: 'Ka-Band Satelit (Uplink / HTS)',
    shortLabel: 'Ka-Band UL',
    region: 'mmWave',
    minMHz: 27500,
    maxMHz: 30000,
    bandwidthMHz: 2500,
    duplexMode: 'Unpaired',
    category: 'satellite',
    licenseType: 'isr',
    allocationStatus: 'Primer',
    typicalUses: [
      'Feeder link gateway dan uplink terminal HTS seperti SATRIA-1',
      'Backhaul satelit broadband berkapasitas sangat tinggi',
      'Komunikasi darurat bergerak (mobile satellite terminal) berkecepatan tinggi',
    ],
    indonesiaContext:
      'Pasangan uplink dari Ka-Band downlink yang menopang kapasitas gateway nasional satelit HTS (termasuk SATRIA-1 di sejumlah gateway bumi Indonesia). Penempatan dan ukuran antena stasiun gateway dirancang untuk memitigasi redaman hujan tropis.',
    regulationRef: 'TASFRI 2026 — Permenkomdigi No. 8 Tahun 2026 (ITU RR 2024)',
  },
];
