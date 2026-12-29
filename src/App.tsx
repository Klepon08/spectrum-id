import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BandComparator } from "./components/BandComparator";
import { BandInspector } from "./components/BandInspector";
import { CommandPalette } from "./components/CommandPalette";
import { Header, MobileWorkspaceNav } from "./components/Header";
import { PropagationPreview } from "./components/PropagationPreview";
import { RegulationModal } from "./components/RegulationModal";
import { RfCalculator } from "./components/RfCalculator";
import { SearchFilterBar } from "./components/SearchFilterBar";
import {
  SpectrumBandList,
  SpectrumHeroAnalyzer,
} from "./components/SpectrumRibbon";
import { Badge, VerificationBadge } from "./components/ui/Badge";
import { Button } from "./components/ui/Button";
import {
  LICENSE_TYPE_META,
  SERVICE_CATEGORY_META,
  SPECTRUM_BANDS,
} from './data/spectrumBands';
import { useTheme } from './hooks/useTheme';
import { findMatchingBands, formatFrequency } from './lib/rfMath';
import type {
  LicenseType,
  ServiceCategory,
  SpectrumBand,
  VerificationStatus,
  WorkspaceView,
} from "./types/spectrum";

const DEFAULT_WORKSPACE_VIEW: WorkspaceView = "spectrum";
const DEFAULT_SELECTED_BAND_ID = "cell-n28-700";
const DEFAULT_COMPARE_BAND_B_ID = "cell-n41-2600";

const VALID_WORKSPACE_VIEWS: readonly WorkspaceView[] = [
  "spectrum",
  "planner",
  "compare",
  "intelligence",
];

const VERIFICATION_LEGEND: readonly {
  status: VerificationStatus;
  description: string;
}[] = [
  {
    status: "VERIFIED",
    description:
      "Terkonfirmasi langsung pada dokumen resmi regulator (TASFRI / rilis Komdigi) atau lembar spesifikasi pabrikan.",
  },
  {
    status: "PARTIALLY_VERIFIED",
    description:
      "Referensi utama tersedia, tetapi sebagian parameter teknis belum dikonfirmasi penuh pada dokumen primer.",
  },
  {
    status: "UNVERIFIED",
    description:
      "Catatan masih menunggu sumber primer resmi dan ditandai secara transparan tanpa nilai spekulatif.",
  },
  {
    status: "HISTORICAL",
    description:
      "Data entitas lama atau alokasi pra-konsolidasi yang disimpan untuk konteks riwayat korporasi.",
  },
];

const PLANNER_UPCOMING_ITEMS: readonly {
  title: string;
  detail: string;
  phase: string;
}[] = [
  {
    title: 'Peta Interaktif Indonesia (Leaflet + OpenStreetMap)',
    detail:
      'Penempatan pin Tx dan Rx langsung di peta, pencarian lokasi via Open-Meteo Geocoding, jarak geodesik, azimuth, dan tilt antena.',
    phase: 'Fase 8.1',
  },
  {
    title: 'Profil Elevasi Tanah & Zona Fresnel (k = 4/3)',
    detail:
      'Tarik 30 sampai 40 sampel kontur tanah nyata, gambar garis LoS dan elips Fresnel ke-1 (100% dan 60%), penghalang manual, serta optimizer tinggi menara.',
    phase: 'Fase 8.2',
  },
  {
    title: 'Full Link Budget, Batas EIRP & Cuaca Live',
    detail:
      'RSL, Fade Margin, Diffraction Loss, Tropical Rain Attenuation via Open-Meteo Weather, SNR, kapasitas Shannon, dan 4 preset Indonesia.',
    phase: 'Fase 8.3',
  },
  {
    title: 'Ekspor Laporan Client-Side (CSV, PDF & JSON)',
    detail:
      'Unduh tabel lintasan CSV, cetak lembar laporan PDF dengan @media print, serta simpan atau muat ulang konfigurasi link dalam format JSON.',
    phase: 'Fase 8.5',
  },
];

const PANEL_MOTION = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
};

function isValidWorkspaceView(value: string | null): value is WorkspaceView {
  return (
    value !== null &&
    (VALID_WORKSPACE_VIEWS as readonly string[]).includes(value)
  );
}

function isValidBandId(value: string | null): value is string {
  return value !== null && SPECTRUM_BANDS.some((band) => band.id === value);
}

function parseUrlState(search: string): {
  view: WorkspaceView;
  bandId: string;
  needsNormalize: boolean;
} {
  const params = new URLSearchParams(search);
  const rawView = params.get("view");
  const rawBand = params.get("band");

  const view = isValidWorkspaceView(rawView) ? rawView : DEFAULT_WORKSPACE_VIEW;
  const bandId = isValidBandId(rawBand) ? rawBand : DEFAULT_SELECTED_BAND_ID;
  const needsNormalize = rawView !== view || rawBand !== bandId;

  return { view, bandId, needsNormalize };
}

function buildWorkspaceUrl(view: WorkspaceView, bandId: string): string {
  const params = new URLSearchParams(window.location.search);
  params.set("view", view);
  params.set("band", bandId);
  return `${window.location.pathname}?${params.toString()}${window.location.hash}`;
}

export default function App() {
  const { resolvedTheme, toggleTheme } = useTheme();

  const initialUrlState = useMemo(
    () =>
      typeof window !== "undefined"
        ? parseUrlState(window.location.search)
        : {
            view: DEFAULT_WORKSPACE_VIEW,
            bandId: DEFAULT_SELECTED_BAND_ID,
            needsNormalize: false,
          },
    [],
  );

  const [activeView, setActiveView] = useState<WorkspaceView>(
    initialUrlState.view,
  );
  const [selectedBandId, setSelectedBandId] = useState<string>(
    initialUrlState.bandId,
  );
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | "all">(
    "all",
  );
  const [licenseFilter, setLicenseFilter] = useState<LicenseType | "all">(
    "all",
  );
  const [compareBandAId, setCompareBandAId] = useState<string>(
    initialUrlState.bandId,
  );
  const [compareBandBId, setCompareBandBId] = useState<string>(() =>
    initialUrlState.bandId === DEFAULT_COMPARE_BAND_B_ID
      ? DEFAULT_SELECTED_BAND_ID
      : DEFAULT_COMPARE_BAND_B_ID,
  );
  const [isRegulationModalOpen, setIsRegulationModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const searchTriggerRef = useRef<HTMLButtonElement | null>(null);

  const pushUrlState = useCallback((view: WorkspaceView, bandId: string) => {
    const nextUrl = buildWorkspaceUrl(view, bandId);
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.pushState({ view, bandId }, "", nextUrl);
    }
  }, []);

  useEffect(() => {
    const parsed = parseUrlState(window.location.search);
    if (parsed.needsNormalize) {
      const normalizedUrl = buildWorkspaceUrl(parsed.view, parsed.bandId);
      window.history.replaceState(
        { view: parsed.view, bandId: parsed.bandId },
        "",
        normalizedUrl,
      );
    }

    const handlePopState = () => {
      const next = parseUrlState(window.location.search);
      setActiveView(next.view);
      setSelectedBandId(next.bandId);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.isComposing || isRegulationModalOpen) {
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [isRegulationModalOpen]);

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
      SPECTRUM_BANDS[0],
    [selectedBandId],
  );

  const handleViewChange = useCallback(
    (nextView: WorkspaceView) => {
      const changed = nextView !== activeView;
      setActiveView(nextView);
      pushUrlState(nextView, selectedBandId);
      if (changed) {
        window.scrollTo({ top: 0 });
      }
    },
    [activeView, pushUrlState, selectedBandId],
  );

  const handleSelectBand = useCallback(
    (band: SpectrumBand) => {
      setSelectedBandId(band.id);
      pushUrlState(activeView, band.id);
    },
    [activeView, pushUrlState],
  );

  const handleJumpToBandFromPalette = useCallback(
    (band: SpectrumBand) => {
      setSelectedBandId(band.id);
      setQuery("");
      setCategoryFilter("all");
      setLicenseFilter("all");
      setActiveView("spectrum");
      pushUrlState("spectrum", band.id);
      window.scrollTo({ top: 0 });
    },
    [pushUrlState],
  );

  const handleResetFilters = () => {
    setQuery("");
    setCategoryFilter("all");
    setLicenseFilter("all");
  };

  const handleCompareBand = (bandId: string) => {
    setCompareBandAId(bandId);
    if (bandId === compareBandBId) {
      setCompareBandBId(
        bandId === DEFAULT_COMPARE_BAND_B_ID
          ? DEFAULT_SELECTED_BAND_ID
          : DEFAULT_COMPARE_BAND_B_ID,
      );
    }
    setSelectedBandId(bandId);
    setActiveView("compare");
    pushUrlState("compare", bandId);
    window.scrollTo({ top: 0 });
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
    pushUrlState("spectrum", band.id);
  };

  const handleOpenRegulationInfo = () => {
    setIsCommandPaletteOpen(false);
    setIsRegulationModalOpen(true);
  };

  const selectedCatMeta = SERVICE_CATEGORY_META[selectedBand.category];
  const selectedLicMeta = LICENSE_TYPE_META[selectedBand.licenseType];

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-canvas text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:border focus:border-accent-fill focus:bg-accent-fill focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-accent"
        >
          Lewati ke konten utama
        </a>

        <Header
          activeView={activeView}
          onViewChange={handleViewChange}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onOpenRegulationInfo={handleOpenRegulationInfo}
          resolvedTheme={resolvedTheme}
          onToggleTheme={toggleTheme}
          searchTriggerRef={searchTriggerRef}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 pt-4 pb-24 focus:outline-none sm:px-6 sm:pt-5 md:pb-14 lg:px-8"
        >
          <AnimatePresence mode="wait" initial={false}>
            {activeView === 'spectrum' && (
              <motion.div
                key="spectrum"
                id="workspace-panel-spectrum"
                role="tabpanel"
                aria-labelledby="workspace-tab-spectrum"
                {...PANEL_MOTION}
                className="space-y-4 sm:space-y-5"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0">
                    <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.03em] text-ink sm:text-[28px]">
                      Peta Spektrum TASFRI 2026
                    </h1>
                    <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">
                      Eksplorasi Spektrum &amp; Perencanaan Link RF Indonesia ·
                      Permenkomdigi No. 8 Tahun 2026
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const el = document.getElementById(
                          'spectrum-search-input',
                        );
                        el?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'center',
                        });
                        el?.focus({ preventScroll: true });
                      }}
                    >
                      Filter {SPECTRUM_BANDS.length} Pita
                    </Button>
                    <p className="rf-num text-[11px] text-ink-muted">
                      Diperbarui: TASFRI 2026
                    </p>
                  </div>
                </div>

                {/* Full-Width Hero Interactive Spectrum Analyzer */}
                <SpectrumHeroAnalyzer
                  allBands={SPECTRUM_BANDS}
                  matchedBandIds={matchedBandIds}
                  isFilterActive={isFilterActive}
                  selectedBandId={selectedBand.id}
                  onSelectBand={handleSelectBand}
                />

                {/* 2-Column Split: Live Ideal Propagation Schematic | Calm Band Inspector */}
                <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
                  <div className="min-w-0 lg:col-span-7 xl:col-span-8">
                    <PropagationPreview
                      band={selectedBand}
                      onOpenPlanner={() => handleViewChange('planner')}
                    />
                  </div>

                  <div className="min-w-0 lg:col-span-5 xl:col-span-4">
                    <BandInspector
                      band={selectedBand}
                      onCompareBand={handleCompareBand}
                    />
                  </div>
                </div>

                {/* Context Details for Selected Band */}
                <section
                  aria-label={`Konteks regulasi dan penggunaan ${selectedBand.shortLabel}`}
                  className="surface-card grid grid-cols-1 divide-y divide-border rounded-2xl md:grid-cols-2 md:divide-x md:divide-y-0"
                >
                  <div className="space-y-1.5 px-5 py-4">
                    <h2 className="text-xs font-semibold text-ink">
                      Penggunaan Umum: {selectedBand.shortLabel}
                    </h2>
                    <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink-muted marker:text-border-control">
                      {selectedBand.typicalUses.map((use) => (
                        <li key={use}>{use}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1.5 px-5 py-4">
                    <h2 className="text-xs font-semibold text-ink">
                      Konteks Indonesia
                    </h2>
                    <p className="text-xs leading-relaxed text-ink-muted">
                      {selectedBand.indonesiaContext}
                    </p>
                    <p className="rf-num pt-1 text-[11px] text-ink-muted">
                      {selectedBand.regulationRef}
                    </p>
                  </div>
                </section>

                {/* Below the fold: Compact 1-Row Search/Filter + Scannable 23-Band List */}
                <div className="space-y-3 pt-2">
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

                  <SpectrumBandList
                    allBands={SPECTRUM_BANDS}
                    matchedBandIds={matchedBandIds}
                    isFilterActive={isFilterActive}
                    selectedBandId={selectedBand.id}
                    searchQuery={query}
                    onSelectBand={handleSelectBand}
                    onSelectSuggestedBand={handleSelectSuggestedBand}
                    onResetFilters={handleResetFilters}
                  />
                </div>
              </motion.div>
            )}

            {activeView === 'planner' && (
              <motion.div
                key="planner"
                id="workspace-panel-planner"
                role="tabpanel"
                aria-labelledby="workspace-tab-planner"
                {...PANEL_MOTION}
                className="space-y-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0">
                    <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[28px]">
                      Link Planner RF
                    </h1>
                    <p className="mt-1 text-sm text-ink-muted">
                      Kalkulasi propagasi ruang bebas (FSPL) untuk pita aktif.
                      Peta elevasi tanah dan Full Link Budget dijadwalkan pada
                      Fase 8.
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Badge variant={selectedBand.category} dot mono>
                      {selectedBand.shortLabel}
                    </Badge>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsCommandPaletteOpen(true)}
                    >
                      Ganti Pita
                    </Button>
                  </div>
                </div>

                <section
                  aria-labelledby="planner-fspl-heading"
                  className="surface-card rounded-2xl p-5 sm:p-6"
                >
                  <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
                    <h2
                      id="planner-fspl-heading"
                      className="text-base font-semibold tracking-tight text-ink"
                    >
                      Kalkulator Propagasi Dasar (FSPL)
                    </h2>
                    <span className="rf-num text-xs text-ink-muted">
                      {formatFrequency(selectedBand.minMHz)} -{' '}
                      {formatFrequency(selectedBand.maxMHz)}
                    </span>
                  </div>
                  <RfCalculator selectedBand={selectedBand} />
                </section>

                <section
                  aria-labelledby="planner-roadmap-heading"
                  className="surface-card rounded-2xl px-5 py-5 sm:px-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <h2
                        id="planner-roadmap-heading"
                        className="text-sm font-semibold text-ink"
                      >
                        Modul Link Planning Lanjutan
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Seluruh komponen di bawah belum aktif dan akan dibangun
                        sesuai urutan roadmap tanpa API berbayar.
                      </p>
                    </div>
                    <Badge variant="neutral">Terjadwal Fase 8</Badge>
                  </div>

                  <div className="divide-y divide-border">
                    {PLANNER_UPCOMING_ITEMS.map((item) => (
                      <div
                        key={item.title}
                        className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                            {item.detail}
                          </p>
                        </div>
                        <Badge variant="neutral" mono className="self-start">
                          {item.phase}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </section>
              </motion.div>
            )}

            {activeView === 'compare' && (
              <motion.div
                key="compare"
                id="workspace-panel-compare"
                role="tabpanel"
                aria-labelledby="workspace-tab-compare"
                {...PANEL_MOTION}
                className="space-y-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0">
                    <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[28px]">
                      Pembanding 2 Pita
                    </h1>
                    <p className="mt-1 text-sm text-ink-muted">
                      Evaluasi selisih redaman ruang bebas (ΔFSPL), lebar pita,
                      dan karakteristik cakupan antar dua pita TASFRI 2026.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleViewChange('spectrum')}
                  >
                    Kembali ke Spektrum
                  </Button>
                </div>

                <section
                  aria-label="Workspace perbandingan dua pita frekuensi"
                  className="surface-card rounded-2xl p-5 sm:p-6"
                >
                  <BandComparator
                    bands={SPECTRUM_BANDS}
                    bandAId={compareBandAId}
                    bandBId={compareBandBId}
                    onBandAChange={setCompareBandAId}
                    onBandBChange={setCompareBandBId}
                    onSwapBands={handleSwapCompareBands}
                  />
                </section>
              </motion.div>
            )}

            {activeView === 'intelligence' && (
              <motion.div
                key="intelligence"
                id="workspace-panel-intelligence"
                role="tabpanel"
                aria-labelledby="workspace-tab-intelligence"
                {...PANEL_MOTION}
                className="space-y-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0">
                    <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[28px]">
                      Intelijen RF Indonesia
                    </h1>
                    <p className="mt-1 text-sm text-ink-muted">
                      Ruang kerja relasional GTRID-Lite untuk kepemilikan
                      spektrum operator dan katalog perangkat atau chipset
                      terverifikasi.
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsCommandPaletteOpen(true)}
                    >
                      Pilih Pita
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleOpenRegulationInfo}
                    >
                      Kebijakan Sumber
                    </Button>
                  </div>
                </div>

                <section
                  aria-labelledby="intel-active-band-heading"
                  className="surface-card overflow-hidden rounded-2xl"
                >
                  <span
                    className="block h-[2px] w-full"
                    style={{ backgroundColor: selectedCatMeta.hex }}
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-4 border-b border-border px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-medium text-ink-muted">
                        Pita Referensi Aktif (tersinkron dengan URL)
                      </p>
                      <h2
                        id="intel-active-band-heading"
                        className="text-lg font-semibold text-ink"
                      >
                        {selectedBand.name}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <Badge variant={selectedBand.category} dot>
                          {selectedCatMeta.shortLabel}
                        </Badge>
                        <Badge variant="neutral">
                          {selectedLicMeta.shortLabel}
                        </Badge>
                        <span className="rf-num text-xs text-ink-muted">
                          {formatFrequency(selectedBand.minMHz)} -{' '}
                          {formatFrequency(selectedBand.maxMHz)}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleViewChange('spectrum')}
                    >
                      Lihat Spesifikasi Pita
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
                    <div className="space-y-3 px-5 py-6 sm:px-6">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-ink">
                          Kepemilikan Spektrum Operator
                        </h3>
                        <Badge variant="neutral" mono>
                          Task 6.4 / 8.4
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-ink-muted">
                        Dataset lokal operator Indonesia (memisahkan merek
                        komersial seperti Telkomsel, Indosat Ooredoo Hutchison,
                        dan XLSmart dari entitas hukum pemegang izin) belum
                        dimuat pada tahap ini agar tidak menampilkan angka tanpa
                        sumber terverifikasi.
                      </p>
                    </div>

                    <div className="space-y-3 px-5 py-6 sm:px-6">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-ink">
                          Katalog Perangkat &amp; Chipset
                        </h3>
                        <Badge variant="neutral" mono>
                          Task 6.4 / 8.4
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-ink-muted">
                        Katalog smartphone 4G/5G, router Wi-Fi, modul IoT/LoRa,
                        dan chipset dengan referensi dukungan band 3GPP serta
                        catatan sertifikasi Komdigi/DJID akan dihubungkan
                        langsung ke pita aktif pada Fase 6.4 dan Fase 8.4.
                      </p>
                    </div>
                  </div>
                </section>

                <section
                  aria-labelledby="intel-provenance-heading"
                  className="surface-card rounded-2xl px-5 py-5 sm:px-6"
                >
                  <div className="border-b border-border pb-3">
                    <h2
                      id="intel-provenance-heading"
                      className="text-sm font-semibold text-ink"
                    >
                      Standar Status Verifikasi Sumber (Provenance)
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Setiap catatan pita, operator, dan perangkat pada
                      GTRID-Lite wajib membawa salah satu status verifikasi
                      berikut.
                    </p>
                  </div>
                  <div className="divide-y divide-border">
                    {VERIFICATION_LEGEND.map((item) => (
                      <div
                        key={item.status}
                        className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4"
                      >
                        <div className="sm:w-48 sm:shrink-0">
                          <VerificationBadge status={item.status} />
                        </div>
                        <p className="text-xs leading-relaxed text-ink-muted">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer
          id="sumber-regulasi"
          className="mt-auto border-t border-border bg-surface pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0 no-print"
        >
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-5 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-medium text-ink">
                Referensi Permenkomdigi Nomor 8 Tahun 2026 (TASFRI 2026) &amp;
                ITU Radio Regulations 2024
              </p>
              <p className="text-xs text-ink-muted">
                Alat referensi edukatif frontend statis, bukan pengganti dokumen
                resmi regulator.
              </p>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleOpenRegulationInfo}
              aria-label="Buka modal detail referensi regulasi TASFRI 2026"
            >
              Detail Regulasi
            </Button>
          </div>
        </footer>

        <MobileWorkspaceNav
          activeView={activeView}
          onViewChange={handleViewChange}
        />

        <CommandPalette
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          bands={SPECTRUM_BANDS}
          activeView={activeView}
          selectedBandId={selectedBand.id}
          onSelectWorkspace={handleViewChange}
          onSelectBand={handleJumpToBandFromPalette}
          onOpenRegulationInfo={handleOpenRegulationInfo}
          returnFocusRef={searchTriggerRef}
        />

        <RegulationModal
          isOpen={isRegulationModalOpen}
          onClose={() => setIsRegulationModalOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
