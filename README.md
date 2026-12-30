# spectrum-id

Aplikasi web untuk mengeksplorasi alokasi spektrum frekuensi radio Indonesia berdasarkan **TASFRI 2026 (Permenkomdigi No. 8 Tahun 2026)**, dilengkapi kalkulator *link budget* dan analisis profil Zona Fresnel.

Pengembangan aplikasi ini berangkat dari kebutuhan rujukan cepat terhadap dokumen TASFRI yang tebal dan padat. Melalui antarmuka visual, pengguna dapat memeriksa rentang pita, skema perizinan (IPFR, ISR, dan Izin Kelas), serta memperkirakan kelayakan lintasan *line-of-sight* untuk keperluan studi maupun perancangan awal sistem telekomunikasi. Seluruh proses komputasi dijalankan langsung di sisi peramban tanpa memerlukan peladen (*backend*).

**Demo Langsung:** [https://spectrum-id.vercel.app](https://spectrum-id.vercel.app)

![Tampilan utama spectrum-id](docs/screenshots/spectrum-light.jpg)

## Tangkapan Layar

| Mode Gelap | Perencana Tautan RF |
| --- | --- |
| ![Mode Gelap](docs/screenshots/spectrum-dark.jpg) | ![Perencana Tautan RF](docs/screenshots/link-planner.jpg) |

| Profil Elevasi dan Zona Fresnel | Pembanding Dua Pita |
| --- | --- |
| ![Profil Elevasi dan Zona Fresnel](docs/screenshots/fresnel-profile.jpg) | ![Pembanding Dua Pita](docs/screenshots/band-comparator.jpg) |

## Fitur Utama

- **Peta Spektrum TASFRI 2026**: Memuat 26 pita frekuensi utama pada rentang `87,5 MHz` hingga `30 GHz` yang dikelompokkan ke dalam lima kategori dinas radio (*Seluler*, *Satelit*, *Izin Kelas*, *Penyiaran*, serta *Aviasi & Maritim*), disertai fitur perbesaran skala frekuensi, informasi *uplink/downlink*, *duplex gap*, dan batas EIRP.
- **Pencarian dan Penyaringan (`Ctrl+K`)**: Mendukung pencarian berdasarkan nilai frekuensi (`703 MHz`, `2.4 GHz`, `2,4 GHz`, `2600`), nomor pita 3GPP (`n28`, `n41`), maupun nama layanan (`LoRa`, `SATRIA`).
- **Perencana Tautan dan Zona Fresnel**: Memungkinkan penentuan titik pemancar (Tx) dan penerima (Rx) pada peta Indonesia berbasis Leaflet dan OpenStreetMap. Data profil elevasi serta parameter cuaca ditarik dari Open-Meteo, dengan mekanisme cadangan ke model bidang datar atau masukan manual saat luring. Perhitungan mencakup *Free-Space Path Loss* (FSPL), *fade margin*, *signal-to-noise ratio* (SNR), jari-jari Zona Fresnel pertama ($k = 4/3$), serta redaman difraksi *knife-edge* mengacu pada rekomendasi ITU-R P.526.
- **Pembanding Dua Pita Frekuensi**: Menyajikan perbandingan selisih redaman ruang bebas ($\Delta\text{FSPL}$), lebar pita, panjang gelombang ($\lambda$), dan kurva propagasi pada rentang jarak `0,1` hingga `50 km`.
- **Basis Data Operator dan Perangkat**: Merangkum data 6 operator seluler di Indonesia, 23 catatan kepemilikan pita frekuensi, serta 13 referensi perangkat dan modul IoT beserta status verifikasi sumbernya.
- **Ekspor dan Penyimpanan**: Menyediakan ekspor laporan dalam format CSV, penyimpanan dan pemuatan ulang berkas proyek JSON, serta pencetakan ringkasan ke PDF langsung melalui peramban.

## Sumber Data

- **Permenkomdigi No. 8 Tahun 2026** (Tabel Alokasi Spektrum Frekuensi Radio Indonesia / TASFRI 2026) dan **ITU Radio Regulations 2024**.
- Peta dasar dari **OpenStreetMap**, serta layanan *geocoding*, elevasi permukaan, dan data cuaca dari **Open-Meteo**.

> Catatan: Aplikasi ini disusun sebagai alat bantu pembelajaran dan estimasi awal, bukan pengganti dokumen regulasi resmi. Untuk kebutuhan pengajuan IPFR/ISR maupun sertifikasi perangkat, tetap mengacu pada ketentuan resmi Kementerian Komunikasi dan Digital (Komdigi).

## Teknologi

React, TypeScript, Vite, Tailwind CSS, Motion, Leaflet, dan Recharts.

## Instalasi dan Penggunaan

Instalasi dependensi dan menjalankan server pengembangan:

```bash
npm install
npm run dev
```

Menjalankan pengujian unit dan kompilasi produksi:

```bash
npm test
npm run build
```
