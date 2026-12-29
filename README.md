# spectrum-id

**Interactive Indonesian Radio Frequency Spectrum Explorer** — aplikasi web statis untuk menjelajahi alokasi pita frekuensi radio utama di Indonesia mengacu pada **Permenkomdigi Nomor 8 Tahun 2026 (TASFRI 2026)**, mengecek skema perizinan suatu frekuensi secara cepat, dan menghitung parameter propagasi dasarnya ($\lambda$ serta *Free-Space Path Loss*).

Dokumen resmi TASFRI berbentuk tabel ratusan halaman yang cukup berat untuk dipindai cepat saat belajar, merancang tautan RF awal, atau memeriksa pita Izin Kelas. `spectrum-id` menyaring informasi tersebut ke dalam antarmuka editorial terang yang ringkas, terstruktur, dan dapat dijalankan langsung di browser tanpa backend.

---

## Live Demo & Screenshot

- **Live Demo:** `[Belum di-deploy — ganti dengan URL Vercel / Cloudflare Pages]`
- **Preview:** `[Tambahkan tangkapan layar aplikasi di sini, misalnya docs/preview.png]`

---

## Fitur Utama

1. **Peta Spektrum Interaktif (`SpectrumRibbon`)**
   - Mengelompokkan 23 pita frekuensi utama ke dalam 4 rentang: **VHF**, **UHF**, **SHF / Sub-6 GHz+**, dan **mmWave** (FR2 / 26 GHz+).
   - Kode warna konsisten untuk 5 kategori dinas radio serta penanda khusus **5G** bagi 5 pita prioritas 5G Indonesia.
   - Menyorot pita hasil pencarian/filter, meredupkan pita yang tidak cocok, dan menampilkan saran hingga **3 pita terdekat** bila angka frekuensi berada di luar dataset (serta mendeteksi bila pita sebenarnya tersembunyi oleh filter aktif).

2. **Pencarian & Filter Cepat ("Cek Frekuensi") (`SearchFilterBar`)**
   - Mendukung input angka frekuensi dengan satuan maupun tanpa satuan (`703 MHz`, `2.4 GHz`, `2,4 GHz`, `2600`, `500 kHz`), termasuk koma desimal gaya Indonesia.
   - Mendukung pencarian teks bertingkat (*Tier 1*: `id`, `name`, `shortLabel`, `band3gpp`; *Tier 2* fallback: `typicalUses` dan `indonesiaContext`) sehingga kueri kode seperti `n28` mengembalikan pita `n28` secara tepat tanpa tercampur catatan konteks pita lain.
   - Dilengkapi *quick chips* (`703 MHz`, `2.4 GHz`, `n41`, `LoRa`, `SATRIA`), filter **Kategori Layanan**, filter **Skema Izin** (*Izin Pita*, *ISR*, *Izin Kelas*), hitungan hasil *real-time*, dan tombol reset.

3. **Panel Detail Teknis (`BandInspector`)**
   - Panel *sticky* di desktop yang menampilkan rentang frekuensi utama, frekuensi tengah, lebar pita aktif, status alokasi (Primer / Sekunder), band 3GPP, penggunaan umum, konteks Indonesia, serta referensi regulasi.
   - Untuk pita **FDD**, rincian **Uplink (UL)**, **Downlink (DL)**, dan *duplex gap* ditampilkan secara terpisah.
   - Tombol **"Bandingkan Pita Ini"** langsung mengirim pita aktif ke slot perbandingan dan mengarahkan layar ke `BandComparator`.

4. **Kalkulator RF Terintegrasi (`RfCalculator`)**
   - Otomatis mengikuti frekuensi tengah pita yang sedang dipilih dan menyediakan mode input manual (MHz) dengan tombol **"Ikuti Pita Aktif"**.
   - Menghitung panjang gelombang ($\lambda = c / f$, dengan $c = 299.792.458\text{ m/s}$) dan *Free-Space Path Loss*:

     $$\text{FSPL(dB)} = 20\log_{10}(d_{\text{km}}) + 20\log_{10}(f_{\text{MHz}}) + 32.44$$

   - Slider jarak `0,1 km – 50 km`, preset cepat (`0,5`, `1`, `5`, `10`, `25 km`), dan grafik kurva redaman vs. jarak interaktif berbasis Recharts (`ReferenceLine` & `ReferenceDot` pada jarak aktif).

5. **Pembanding 2 Pita (`BandComparator`)**
   - Perbandingan berdampingan untuk rentang, frekuensi tengah, lebar pita, moda dupleks/izin, $\lambda$, FSPL pada `1 km` & `5 km`, selisih redaman ($\Delta\text{FSPL}$), dan rasio jangkauan ruang bebas ($10^{\Delta\text{FSPL}/20}$).
   - Preset cepat (`n28 vs n41`, `Wi-Fi 2,4 vs 5,8 GHz`, `n28 vs n258`), tombol tukar posisi (Swap), ringkasan dinamis *trade-off* cakupan vs. kapasitas, serta grafik *overlay* 2 kurva FSPL.

6. **Modal Referensi Regulasi (`RegulationModal`)**
   - Aksesibel via keyboard (`Escape`, *focus trap* `Tab`/`Shift+Tab`, pengembalian fokus ke tombol pemicu), memuat ringkasan referensi regulasi, 3 skema izin spektrum, dan disclaimer penggunaan.

---

## Cakupan Dataset & Referensi Regulasi

Dataset lokal di [`src/data/spectrumBands.ts`](src/data/spectrumBands.ts) berisi **23 pita frekuensi utama Indonesia** yang terurut menaik (`87,5 MHz` – `30.000 MHz`):

| Kelompok | Jumlah | Contoh Pita |
| --- | :---: | --- |
| **VHF** (`30 – 300 MHz`) | 3 | Radio FM (`87,5–108 MHz`), VHF ATC (`118–137 MHz`), VHF Maritim Kanal 16 (`156–174 MHz`) |
| **UHF** (`300 – 3.000 MHz`) | 10 | TV Digital DVB-T2 (`478–694 MHz`), 5G/4G `n28`/`n3`/`n1`/`n40`/`n41`, `n5`/`n8`, LoRaWAN AS923-2 (`920–923 MHz`), Wi-Fi 2,4 GHz |
| **SHF / Sub-6 GHz+** (`3 – 30 GHz`) | 8 | C-Band DL/UL, Wi-Fi 5 GHz UNII-1/2A & 5,8 GHz, Wi-Fi 6E Lower 6 GHz (`5925–6425 MHz`), Ku-Band DL/UL, Ka-Band DL (SATRIA-1) |
| **mmWave** (`FR2 / ≥ 24,25 GHz`) | 2 | 5G mmWave 26 GHz `n258` (`24,25–27,5 GHz`), Ka-Band UL HTS / SATRIA-1 (`27,5–30 GHz`) |

**Referensi sumber data:**
- **Permenkomdigi Nomor 8 Tahun 2026** tentang Tabel Alokasi Spektrum Frekuensi Radio Indonesia (**TASFRI 2026**), mengacu pada **ITU Radio Regulations edisi 2024**.
- **Rilis resmi Kementerian Komdigi 2026** terkait 5 pita prioritas 5G Indonesia (`n28` 700 MHz, `n3` 1.800 MHz, `n1` 2.100 MHz, `n40` 2.300 MHz, `n41` 2.600 MHz) serta ketentuan pemanfaatan pita **Izin Kelas** (`920–923 MHz`, `2,4 GHz`, `5/5,8 GHz`, `6 GHz`).

> **Catatan & Disclaimer:** Aplikasi ini disusun sebagai alat bantu edukatif dan referensi cepat. Pada pita FDD (`n28`, `n5`, `n8`, `n3`, `n1`), nilai `bandwidthMHz` merepresentasikan total lebar pita aktif berpasangan (`UL + DL`), tidak termasuk *duplex gap*. Perhitungan propagasi menggunakan model ideal ruang bebas (FSPL) tanpa faktor redaman hujan, halangan bangunan, gain antena, atau interferensi. Untuk pengajuan **IPFR**, **ISR**, alokasi kanal rinci, dan sertifikasi perangkat, selalu rujuk dokumen resmi Kementerian Komdigi RI.

---

## Tech Stack & Arsitektur

Aplikasi berjalan **100% frontend statis** — tanpa autentikasi, backend, database, maupun panggilan API eksternal.

- **UI & Bahasa:** React `19` + TypeScript (*strict mode*, tanpa `any`)
- **Build Tool:** Vite `8` (Rolldown dengan *vendor code splitting*: `vendor-react`, `vendor-recharts`, `vendor-ui`)
- **Styling:** Tailwind CSS `v4` (`@tailwindcss/vite`, tema *Technical Editorial Light Mode*, font `Inter` + `JetBrains Mono` `tabular-nums`)
- **Ikon & Grafik:** `lucide-react` & `recharts` `v3`

```text
spectrum-id/
├── docs/
│   ├── PRD.md              # Spesifikasi produk MVP
│   ├── TASKS.md            # Daftar kerja 5 fase (14 task selesai)
│   └── MEMORY.md           # Ringkasan keputusan teknis & status proyek
├── src/
│   ├── components/
│   │   ├── Header.tsx
│   │   ├── SearchFilterBar.tsx
│   │   ├── SpectrumRibbon.tsx
│   │   ├── BandInspector.tsx
│   │   ├── RfCalculator.tsx
│   │   ├── BandComparator.tsx
│   │   └── RegulationModal.tsx
│   ├── data/
│   │   └── spectrumBands.ts  # 23 pita TASFRI 2026 & metadata kategori/izin
│   ├── lib/
│   │   └── rfMath.ts         # Fungsi murni RF, pencarian, & formatter angka id-ID
│   ├── types/
│   │   └── spectrum.ts       # Kontrak tipe TypeScript strict
│   ├── App.tsx
│   ├── index.css             # Design tokens @theme & utility .rf-num
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Menjalankan Secara Lokal

Pastikan Node.js (disarankan LTS v20+) dan npm sudah terpasang:

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan server pengembangan
npm run dev

# 3. Typecheck & build produksi
npm run build

# 4. Pratinjau hasil build produksi secara lokal
npm run preview
```

---

## Panduan Deploy

Karena seluruh data disimpan statis di client, proyek ini bisa di-deploy gratis tanpa variabel lingkungan (*environment variables*):

| Pengaturan | Vercel | Cloudflare Pages |
| --- | --- | --- |
| **Framework Preset** | Vite | Vite |
| **Build Command** | `npm run build` | `npm run build` |
| **Output Directory** | `dist` | `dist` |
| **Environment Variables** | Tidak diperlukan | Tidak diperlukan |

---

## Batasan Ruang Lingkup (MVP)

Di luar cakupan versi saat ini: autentikasi pengguna, backend/database, *scraping* real-time ke situs regulasi, peta GIS / lokasi BTS, visualisasi 3D, serta halaman admin/CMS.
