import {
  BookOpen,
  Calculator,
  FileText,
  GitCompareArrows,
  Layers,
  Search,
} from 'lucide-react';
import { Header } from './components/Header';

const CATEGORY_LEGEND = [
  { label: 'Seluler (4G/5G)', dotClass: 'bg-cat-cellular' },
  { label: 'Izin Kelas / IoT', dotClass: 'bg-cat-iot' },
  { label: 'Penyiaran', dotClass: 'bg-cat-broadcast' },
  { label: 'Satelit', dotClass: 'bg-cat-satellite' },
  { label: 'Penerbangan / Maritim', dotClass: 'bg-cat-aviation' },
] as const;

const REGION_PLACEHOLDERS = [
  { name: 'VHF', range: '30 – 300 MHz' },
  { name: 'UHF', range: '300 MHz – 3 GHz' },
  { name: 'SHF / Sub-6', range: '3 – 30 GHz' },
  { name: 'mmWave', range: '24 – 30+ GHz' },
] as const;

const INSPECTOR_FIELDS = [
  'Rentang Frekuensi',
  'Lebar Pita',
  'Skema Izin',
  'Status Alokasi',
  'Moda Dupleks / 3GPP',
  'Konteks Indonesia',
] as const;

export default function App() {
  const handleOpenRegulationInfo = () => {
    const footerEl = document.getElementById('sumber-regulasi');
    footerEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Header onOpenRegulationInfo={handleOpenRegulationInfo} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Placeholder Pencarian & Filter Cepat (Task 3.1) */}
        <section
          aria-labelledby="section-search-heading"
          className="rounded-xl border border-border bg-surface p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <h2
                id="section-search-heading"
                className="text-sm font-semibold text-ink"
              >
                Cek Frekuensi &amp; Filter Cepat
              </h2>
            </div>
            <span className="rf-num text-[11px] text-ink-muted">
              SearchFilterBar · Task 3.1
            </span>
          </div>

          <div className="mt-3 rounded-lg border border-dashed border-border bg-canvas px-4 py-3.5">
            <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">
              Area pencarian frekuensi (contoh:{' '}
              <span className="rf-num rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-ink">
                703 MHz
              </span>
              ,{' '}
              <span className="rf-num rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-ink">
                2.4 GHz
              </span>
              ,{' '}
              <span className="rf-num rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-ink">
                n41
              </span>
              ), filter kategori layanan, dan filter skema izin akan dipasang di
              sini.
            </p>
          </div>
        </section>

        {/* Grid Utama: Peta Spektrum (kiri) & Panel Detail Teknis (kanan) */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Placeholder Peta Spektrum Interaktif (Task 3.2) */}
          <section
            aria-labelledby="section-ribbon-heading"
            className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5 lg:col-span-7 xl:col-span-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                <h2
                  id="section-ribbon-heading"
                  className="text-sm font-semibold text-ink"
                >
                  Peta Spektrum Interaktif
                </h2>
              </div>
              <span className="rf-num text-[11px] text-ink-muted">
                SpectrumRibbon · Task 3.2
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-b border-border pb-3">
              {CATEGORY_LEGEND.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-1.5 text-xs text-ink-muted"
                >
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-sm ${item.dotClass}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {REGION_PLACEHOLDERS.map((region) => (
                <div
                  key={region.name}
                  className="rounded-lg border border-dashed border-border bg-canvas p-3.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-ink">
                      {region.name}
                    </span>
                    <span className="rf-num text-[11px] text-ink-muted">
                      {region.range}
                    </span>
                  </div>
                  <div className="mt-3 h-10 rounded border border-border/70 bg-surface/70" />
                </div>
              ))}
            </div>
          </section>

          {/* Placeholder Panel Detail Teknis (Task 3.3) */}
          <aside
            aria-labelledby="section-inspector-heading"
            className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5 lg:col-span-5 xl:col-span-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText
                  className="h-4 w-4 text-ink-muted"
                  aria-hidden="true"
                />
                <h2
                  id="section-inspector-heading"
                  className="text-sm font-semibold text-ink"
                >
                  Panel Detail Teknis
                </h2>
              </div>
              <span className="rf-num text-[11px] text-ink-muted">
                BandInspector · Task 3.3
              </span>
            </div>

            <p className="mt-2 text-xs text-ink-muted">
              Pilih salah satu blok pada peta spektrum untuk melihat rincian
              alokasi UL/DL, skema izin, dan konteks regulasi Indonesia.
            </p>

            <dl className="mt-4 divide-y divide-border rounded-lg border border-dashed border-border bg-canvas px-3.5">
              {INSPECTOR_FIELDS.map((field) => (
                <div
                  key={field}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <dt className="text-ink-muted">{field}</dt>
                  <dd className="rf-num text-ink-muted/70">—</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>

        {/* Section Bawah: Kalkulator RF & Pembanding 2 Pita */}
        <section
          aria-label="Alat Analisis Propagasi RF"
          className="grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          {/* Placeholder Kalkulator RF (Task 3.4) */}
          <div className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator
                  className="h-4 w-4 text-ink-muted"
                  aria-hidden="true"
                />
                <h2 className="text-sm font-semibold text-ink">
                  Kalkulator RF (λ &amp; FSPL)
                </h2>
              </div>
              <span className="rf-num text-[11px] text-ink-muted">
                RfCalculator · Task 3.4
              </span>
            </div>

            <div className="mt-3 rounded-lg border border-dashed border-border bg-canvas p-4">
              <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">
                Simulasi panjang gelombang (λ), Free-Space Path Loss (dB) pada
                jarak <span className="rf-num text-ink">0,1–50 km</span>, dan
                kurva redaman vs. jarak akan ditampilkan di bagian ini.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-surface p-3">
                  <p className="text-[11px] text-ink-muted">
                    Panjang Gelombang
                  </p>
                  <p className="rf-num mt-1 text-sm font-medium text-ink-muted/70">
                    — m
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface p-3">
                  <p className="text-[11px] text-ink-muted">FSPL</p>
                  <p className="rf-num mt-1 text-sm font-medium text-ink-muted/70">
                    — dB
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Placeholder Pembanding 2 Pita (Task 3.5) */}
          <div className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitCompareArrows
                  className="h-4 w-4 text-ink-muted"
                  aria-hidden="true"
                />
                <h2 className="text-sm font-semibold text-ink">
                  Pembanding 2 Pita
                </h2>
              </div>
              <span className="rf-num text-[11px] text-ink-muted">
                BandComparator · Task 3.5
              </span>
            </div>

            <div className="mt-3 rounded-lg border border-dashed border-border bg-canvas p-4">
              <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">
                Perbandingan berdampingan dua pita (mis.{' '}
                <span className="rf-num text-ink">700 MHz</span> vs.{' '}
                <span className="rf-num text-ink">2600 MHz</span>) untuk
                melihat selisih redaman ruang bebas pada{' '}
                <span className="rf-num text-ink">1 km</span> &amp;{' '}
                <span className="rf-num text-ink">5 km</span> serta trade-off
                cakupan vs. kapasitas.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-surface p-3">
                  <p className="text-[11px] text-ink-muted">Pita A</p>
                  <p className="rf-num mt-1 text-sm font-medium text-ink-muted/70">
                    —
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface p-3">
                  <p className="text-[11px] text-ink-muted">Pita B</p>
                  <p className="rf-num mt-1 text-sm font-medium text-ink-muted/70">
                    —
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer
        id="sumber-regulasi"
        className="mt-auto border-t border-border bg-surface"
      >
        <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <BookOpen
                  className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                  aria-hidden="true"
                />
                <span>Sumber Data &amp; Referensi Regulasi</span>
              </div>
              <ul className="space-y-1 text-xs leading-relaxed text-ink-muted">
                <li>
                  Permenkomdigi Nomor 8 Tahun 2026 tentang Tabel Alokasi
                  Spektrum Frekuensi Radio Indonesia (TASFRI 2026), mengacu pada
                  ITU Radio Regulations edisi 2024.
                </li>
                <li>
                  Rilis resmi Kementerian Komdigi 2026 mengenai pita seluler
                  4G/5G Indonesia (
                  <span className="rf-num text-ink">n28</span>,{' '}
                  <span className="rf-num text-ink">n3</span>,{' '}
                  <span className="rf-num text-ink">n1</span>,{' '}
                  <span className="rf-num text-ink">n40</span>,{' '}
                  <span className="rf-num text-ink">n41</span>) serta ketentuan
                  pita Izin Kelas (
                  <span className="rf-num text-ink">2,4 GHz</span> &amp;{' '}
                  <span className="rf-num text-ink">5,8 GHz</span>).
                </li>
              </ul>
            </div>

            <p className="rf-num text-[11px] leading-relaxed text-ink-muted md:max-w-xs md:shrink-0 md:text-right">
              Alat referensi edukatif · Bukan pengganti dokumen resmi
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
