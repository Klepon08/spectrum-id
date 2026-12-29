import { BookOpen } from "lucide-react";
import { useMemo, useState } from "react";
import { BandComparator } from "./components/BandComparator";
import { BandInspector } from "./components/BandInspector";
import { Header } from "./components/Header";
import { RegulationModal } from "./components/RegulationModal";
import { RfCalculator } from "./components/RfCalculator";
import { SearchFilterBar } from "./components/SearchFilterBar";
import { SpectrumRibbon } from "./components/SpectrumRibbon";
import { SPECTRUM_BANDS } from "./data/spectrumBands";
import { findMatchingBands } from "./lib/rfMath";
import type {
  LicenseType,
  ServiceCategory,
  SpectrumBand,
} from "./types/spectrum";

const DEFAULT_SELECTED_BAND_ID = "cell-n28-700";
const DEFAULT_COMPARE_BAND_B_ID = "cell-n41-2600";

export default function App() {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | "all">(
    "all",
  );
  const [licenseFilter, setLicenseFilter] = useState<LicenseType | "all">(
    "all",
  );
  const [selectedBandId, setSelectedBandId] = useState<string>(
    DEFAULT_SELECTED_BAND_ID,
  );
  const [compareBandAId, setCompareBandAId] = useState<string>(
    DEFAULT_SELECTED_BAND_ID,
  );
  const [compareBandBId, setCompareBandBId] = useState<string>(
    DEFAULT_COMPARE_BAND_B_ID,
  );
  const [isRegulationModalOpen, setIsRegulationModalOpen] = useState(false);

  const filteredBands = useMemo(
    () =>
      findMatchingBands(SPECTRUM_BANDS, query, categoryFilter, licenseFilter),
    [query, categoryFilter, licenseFilter],
  );

  const matchedBandIds = useMemo(
    () => new Set(filteredBands.map((band) => band.id)),
    [filteredBands],
  );

  const isFilterActive =
    query.trim().length > 0 ||
    categoryFilter !== "all" ||
    licenseFilter !== "all";

  const selectedBand = useMemo(
    () =>
      SPECTRUM_BANDS.find((band) => band.id === selectedBandId) ??
      filteredBands[0] ??
      SPECTRUM_BANDS[0],
    [selectedBandId, filteredBands],
  );

  const handleResetFilters = () => {
    setQuery("");
    setCategoryFilter("all");
    setLicenseFilter("all");
  };

  const handleCompareBand = (bandId: string) => {
    if (bandId === compareBandAId) {
      setCompareBandBId(bandId);
    } else {
      setCompareBandAId(bandId);
    }
    const comparatorEl = document.getElementById("pembanding-pita");
    comparatorEl?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSwapCompareBands = () => {
    setCompareBandAId(compareBandBId);
    setCompareBandBId(compareBandAId);
  };

  const handleSelectSuggestedBand = (band: SpectrumBand) => {
    setSelectedBandId(band.id);
    setQuery("");
    setCategoryFilter("all");
    setLicenseFilter("all");
  };

  const handleOpenRegulationInfo = () => {
    setIsRegulationModalOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Header onOpenRegulationInfo={handleOpenRegulationInfo} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <SearchFilterBar
          query={query}
          onQueryChange={setQuery}
          categoryFilter={categoryFilter}
          onCategoryChange={setCategoryFilter}
          licenseFilter={licenseFilter}
          onLicenseChange={setLicenseFilter}
          matchedCount={filteredBands.length}
          totalCount={SPECTRUM_BANDS.length}
          onReset={handleResetFilters}
        />

        {/* Grid Utama: Peta Spektrum (kiri) & Panel Detail Teknis (kanan) */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7 xl:col-span-8">
            <SpectrumRibbon
              allBands={SPECTRUM_BANDS}
              matchedBandIds={matchedBandIds}
              isFilterActive={isFilterActive}
              selectedBandId={selectedBand.id}
              searchQuery={query}
              onSelectBand={(band) => setSelectedBandId(band.id)}
              onSelectSuggestedBand={handleSelectSuggestedBand}
              onResetFilters={handleResetFilters}
            />
          </div>

          <div className="min-w-0 lg:sticky lg:top-6 lg:col-span-5 xl:col-span-4">
            <BandInspector
              band={selectedBand}
              onCompareBand={handleCompareBand}
            />
          </div>
        </div>

        {/* Section Bawah: Kalkulator RF & Pembanding 2 Pita */}
        <section
          aria-label="Alat Analisis Propagasi RF"
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2"
        >
          <RfCalculator selectedBand={selectedBand} />

          <div id="pembanding-pita" className="min-w-0 scroll-mt-6">
            <BandComparator
              bands={SPECTRUM_BANDS}
              bandAId={compareBandAId}
              bandBId={compareBandBId}
              onBandAChange={setCompareBandAId}
              onBandBChange={setCompareBandBId}
              onSwapBands={handleSwapCompareBands}
            />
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
                  4G/5G Indonesia (<span className="rf-num text-ink">n28</span>,{" "}
                  <span className="rf-num text-ink">n3</span>,{" "}
                  <span className="rf-num text-ink">n1</span>,{" "}
                  <span className="rf-num text-ink">n40</span>,{" "}
                  <span className="rf-num text-ink">n41</span>) serta ketentuan
                  pita Izin Kelas (
                  <span className="rf-num text-ink">2,4 GHz</span> &amp;{" "}
                  <span className="rf-num text-ink">5,8 GHz</span>).
                </li>
              </ul>
            </div>

            <div className="flex flex-col items-start gap-2 md:max-w-xs md:shrink-0 md:items-end">
              <p className="rf-num text-[11px] leading-relaxed text-ink-muted md:text-right">
                Alat referensi edukatif · Bukan pengganti dokumen resmi
              </p>
              <button
                type="button"
                onClick={handleOpenRegulationInfo}
                aria-label="Buka modal detail referensi regulasi TASFRI 2026"
                className="cursor-pointer rounded-md border border-border bg-canvas px-3 py-1.5 text-[11px] font-medium text-ink transition-colors hover:bg-border/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular"
              >
                Detail Referensi Regulasi
              </button>
            </div>
          </div>
        </div>
      </footer>

      <RegulationModal
        isOpen={isRegulationModalOpen}
        onClose={() => setIsRegulationModalOpen(false)}
      />
    </div>
  );
}
