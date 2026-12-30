import { Download, FileJson, Printer, Upload, X } from 'lucide-react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from 'motion/react';
import { createHorizontalSlideVariants } from './lib/motion';
import {
  type ChangeEvent,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BandInspector } from "./components/BandInspector";
import { CommandPalette } from "./components/CommandPalette";
import { DeviceExplorer } from "./components/DeviceExplorer";
import { FresnelProfileCanvas } from "./components/FresnelProfileCanvas";
import { Header, MobileWorkspaceNav } from "./components/Header";
import { OperatorExplorer } from "./components/OperatorExplorer";
import { PropagationPreview } from "./components/PropagationPreview";
import { RegulationModal } from "./components/RegulationModal";
import type { RfLinkParams } from "./components/RfCalculator";
import { CompactFilterPopover, SearchFilterBar } from "./components/SearchFilterBar";
import {
  SpectrumBandList,
  SpectrumHeroAnalyzer,
} from "./components/SpectrumRibbon";
import { Badge, VerificationBadge } from "./components/ui/Badge";
import { Button } from "./components/ui/Button";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import {
  SegmentedControl,
  type SegmentedControlOption,
} from "./components/ui/SegmentedControl";
import { DEVICE_CATALOG } from './data/deviceCatalog';
import {
  OPERATOR_SPECTRUM_HOLDINGS,
  TELECOM_OPERATORS,
} from './data/operatorHoldings';
import { PRESET_SCENARIOS } from './data/presetScenarios';
import {
  LICENSE_TYPE_META,
  SERVICE_CATEGORY_META,
  SPECTRUM_BANDS,
} from './data/spectrumBands';
import { useTheme } from './hooks/useTheme';
import {
  buildLinkReportCsv,
  downloadCsvReport,
  downloadProjectJson,
  parseProjectJson,
  serializeProjectJson,
  triggerPrintReport,
} from './lib/exportReport';
import { fetchTerrainElevationProfile } from './lib/geoApi';
import {
  calculateLinkBudget,
  findMatchingBands,
  formatFrequency,
  getBandCenterFrequencyMHz,
} from './lib/rfMath';
import type {
  GeoApiStatus,
  GeoPoint,
  LicenseType,
  LinkBudgetInput,
  LiveWeatherData,
  ManualObstacle,
  PresetScenario,
  RainConditionPreset,
  ServiceCategory,
  SpectrumBand,
  TerrainSample,
  VerificationStatus,
  WorkspaceView,
} from "./types/spectrum";

const loadMapLinkPicker = () => import('./components/MapLinkPicker');
const loadBandComparator = () => import('./components/BandComparator');
const loadRfCalculator = () => import('./components/RfCalculator');

const LazyMapLinkPicker = lazy(() =>
  loadMapLinkPicker().then((mod) => ({
    default: mod.MapLinkPicker,
  })),
);

const LazyBandComparator = lazy(() =>
  loadBandComparator().then((mod) => ({
    default: mod.BandComparator,
  })),
);

const LazyRfCalculator = lazy(() =>
  loadRfCalculator().then((mod) => ({
    default: mod.RfCalculator,
  })),
);

const MAX_PROJECT_JSON_BYTES = 1_048_576;

const DEFAULT_PRESET = PRESET_SCENARIOS[0];

type IntelligenceTab = 'operators' | 'devices';

const INTELLIGENCE_TAB_OPTIONS: readonly SegmentedControlOption<IntelligenceTab>[] =
  [
    {
      value: 'operators',
      label: 'Operator Spektrum',
      tabId: 'intel-tab-operators',
      controlsId: 'intel-panel-operators',
    },
    {
      value: 'devices',
      label: 'Perangkat & Chipset',
      tabId: 'intel-tab-devices',
      controlsId: 'intel-panel-devices',
    },
  ];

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

  const [viewState, setViewState] = useState<{
    view: WorkspaceView;
    direction: 1 | -1;
  }>(() => ({
    view: initialUrlState.view,
    direction: 1,
  }));
  const activeView = viewState.view;
  const viewDirection = viewState.direction;

  const setActiveViewDirectional = useCallback((nextView: WorkspaceView) => {
    const order: Record<WorkspaceView, number> = {
      spectrum: 0,
      planner: 1,
      compare: 2,
      intelligence: 3,
    };
    setViewState((prev) => {
      if (prev.view === nextView) {
        return prev;
      }
      return {
        view: nextView,
        direction: order[nextView] >= order[prev.view] ? 1 : -1,
      };
    });
  }, []);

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
  const [intelTabState, setIntelTabState] = useState<{
    tab: IntelligenceTab;
    direction: 1 | -1;
  }>({ tab: 'operators', direction: 1 });
  const intelTab = intelTabState.tab;
  const intelDirection = intelTabState.direction;

  const handleIntelTabChange = useCallback((nextTab: IntelligenceTab) => {
    const order: Record<IntelligenceTab, number> = {
      operators: 0,
      devices: 1,
    };
    setIntelTabState((prev) => {
      if (prev.tab === nextTab) {
        return prev;
      }
      return {
        tab: nextTab,
        direction: order[nextTab] >= order[prev.tab] ? 1 : -1,
      };
    });
  }, []);

  const prefersReducedMotion = useReducedMotion() ?? false;
  const handlePrefetchView = useCallback((view: WorkspaceView) => {
    if (view === 'planner') {
      void loadMapLinkPicker();
      void loadRfCalculator();
    } else if (view === 'compare') {
      void loadBandComparator();
    }
  }, []);

  // Preload lazy workspace chunks during idle time so switching tabs never shows a blank flash.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadMapLinkPicker();
      void loadRfCalculator();
      void loadBandComparator();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  const isOverlayOpen = isCommandPaletteOpen || isRegulationModalOpen;

  const workspacePanelVariants = useMemo(
    () => createHorizontalSlideVariants(prefersReducedMotion),
    [prefersReducedMotion],
  );
  const intelSubtabVariants = useMemo(
    () => createHorizontalSlideVariants(prefersReducedMotion),
    [prefersReducedMotion],
  );

  // Shared Link Planner state synced across map, Fresnel canvas, calculator, and exports.
  const [txPoint, setTxPoint] = useState<GeoPoint>(DEFAULT_PRESET.txPoint);
  const [rxPoint, setRxPoint] = useState<GeoPoint>(DEFAULT_PRESET.rxPoint);
  const [txTowerHeightM, setTxTowerHeightM] = useState<number>(
    DEFAULT_PRESET.txTowerHeightM,
  );
  const [rxTowerHeightM, setRxTowerHeightM] = useState<number>(
    DEFAULT_PRESET.rxTowerHeightM,
  );
  const [obstacles, setObstacles] = useState<ManualObstacle[]>(() => [
    ...(DEFAULT_PRESET.obstacles ?? []),
  ]);
  const [terrainProfile, setTerrainProfile] = useState<TerrainSample[]>([]);
  const [geoStatus, setGeoStatus] = useState<GeoApiStatus>('idle');
  const [geoMessage, setGeoMessage] = useState<string>('');
  const [activePresetId, setActivePresetId] = useState<string | null>(
    DEFAULT_PRESET.id,
  );
  const [linkParams, setLinkParams] = useState<RfLinkParams>({
    txPowerDbm: DEFAULT_PRESET.txPowerDbm,
    txAntennaGainDbi: DEFAULT_PRESET.txAntennaGainDbi,
    rxAntennaGainDbi: DEFAULT_PRESET.rxAntennaGainDbi,
    txCableLossDb: DEFAULT_PRESET.txCableLossDb,
    rxCableLossDb: DEFAULT_PRESET.rxCableLossDb,
    bandwidthMHz: DEFAULT_PRESET.bandwidthMHz,
    rxSensitivityDbm: DEFAULT_PRESET.rxSensitivityDbm,
  });
  const [rainPreset, setRainPreset] = useState<RainConditionPreset>(
    DEFAULT_PRESET.rainPreset,
  );
  const [rainRateMmHr, setRainRateMmHr] = useState<number>(
    DEFAULT_PRESET.rainRateMmHr,
  );
  const [liveWeather, setLiveWeather] = useState<LiveWeatherData | null>(null);
  const [weatherStatus, setWeatherStatus] = useState<GeoApiStatus>('idle');
  const [weatherMessage, setWeatherMessage] = useState<string>('');
  const [customFreqOverride, setCustomFreqOverride] = useState<{
    bandId: string;
    freqMHz: number;
  } | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [printedAtLabel, setPrintedAtLabel] = useState<string>(() =>
    new Date().toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
  );

  const searchTriggerRef = useRef<HTMLButtonElement | null>(null);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);
  const skipNextTerrainFetchRef = useRef(false);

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
      setActiveViewDirectional(next.view);
      setSelectedBandId(next.bandId);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [setActiveViewDirectional]);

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

  useEffect(() => {
    const handleBeforePrint = () => {
      setPrintedAtLabel(
        new Date().toLocaleString('id-ID', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      );
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => window.removeEventListener('beforeprint', handleBeforePrint);
  }, []);

  useEffect(() => {
    if (activeView !== 'planner') {
      return;
    }

    if (skipNextTerrainFetchRef.current) {
      skipNextTerrainFetchRef.current = false;
      return;
    }

    const controller = new AbortController();
    setGeoStatus('loading');
    setGeoMessage('Menarik profil elevasi tanah dari Open-Meteo...');

    const timer = window.setTimeout(() => {
      void fetchTerrainElevationProfile(
        txPoint,
        rxPoint,
        36,
        controller.signal,
      ).then((res) => {
        if (controller.signal.aborted) {
          return;
        }
        setTerrainProfile(res.profile);
        setGeoStatus(res.mode === 'online' ? 'live' : 'offline');
        setGeoMessage(res.message);
      });
    }, 260);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeView, txPoint, rxPoint]);

  const handleSwapPlannerPoints = useCallback(() => {
    setTxPoint(rxPoint);
    setRxPoint(txPoint);
  }, [txPoint, rxPoint]);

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

  const plannerFreqMHz =
    customFreqOverride !== null && customFreqOverride.bandId === selectedBand.id
      ? customFreqOverride.freqMHz
      : getBandCenterFrequencyMHz(selectedBand);

  const linkBudgetInput = useMemo<LinkBudgetInput>(
    () => ({
      txPoint,
      rxPoint,
      bandId: selectedBand.id,
      freqMHz: plannerFreqMHz,
      txPowerDbm: linkParams.txPowerDbm,
      txAntennaGainDbi: linkParams.txAntennaGainDbi,
      rxAntennaGainDbi: linkParams.rxAntennaGainDbi,
      txCableLossDb: linkParams.txCableLossDb,
      rxCableLossDb: linkParams.rxCableLossDb,
      bandwidthMHz: linkParams.bandwidthMHz,
      rxSensitivityDbm: linkParams.rxSensitivityDbm,
      txTowerHeightM,
      rxTowerHeightM,
      rainRateMmHr,
    }),
    [
      linkParams,
      plannerFreqMHz,
      rainRateMmHr,
      rxPoint,
      rxTowerHeightM,
      selectedBand.id,
      txPoint,
      txTowerHeightM,
    ],
  );

  const linkBudgetResult = useMemo(
    () =>
      calculateLinkBudget(
        linkBudgetInput,
        terrainProfile,
        obstacles,
        selectedBand,
      ),
    [linkBudgetInput, obstacles, selectedBand, terrainProfile],
  );

  const handleSelectPreset = useCallback(
    (preset: PresetScenario) => {
      setActivePresetId(preset.id);
      setSelectedBandId(preset.bandId);
      setTxPoint(preset.txPoint);
      setRxPoint(preset.rxPoint);
      setTxTowerHeightM(preset.txTowerHeightM);
      setRxTowerHeightM(preset.rxTowerHeightM);
      setObstacles([...(preset.obstacles ?? [])]);
      setLinkParams({
        txPowerDbm: preset.txPowerDbm,
        txAntennaGainDbi: preset.txAntennaGainDbi,
        rxAntennaGainDbi: preset.rxAntennaGainDbi,
        txCableLossDb: preset.txCableLossDb,
        rxCableLossDb: preset.rxCableLossDb,
        bandwidthMHz: preset.bandwidthMHz,
        rxSensitivityDbm: preset.rxSensitivityDbm,
      });
      setRainPreset(preset.rainPreset);
      setRainRateMmHr(preset.rainRateMmHr);
      setLiveWeather(null);
      setWeatherStatus('idle');
      setWeatherMessage('');
      pushUrlState('planner', preset.bandId);
    },
    [pushUrlState],
  );

  const handleExportCsv = useCallback(() => {
    const fileStem = `spectrum-id-${selectedBand.id}-${linkBudgetResult.distanceKm.toFixed(1)}km`;
    const csv = buildLinkReportCsv({
      band: selectedBand,
      input: linkBudgetInput,
      result: linkBudgetResult,
      terrainProfile,
      obstacles,
      rainPreset,
    });
    downloadCsvReport(fileStem, csv);
    setExportFeedback({
      kind: 'success',
      message: `Laporan CSV diunduh (${fileStem}.csv).`,
    });
  }, [
    linkBudgetInput,
    linkBudgetResult,
    obstacles,
    rainPreset,
    selectedBand,
    terrainProfile,
  ]);

  const handlePrintReport = useCallback(() => {
    setPrintedAtLabel(
      new Date().toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    );
    triggerPrintReport(`spectrum-id-laporan-${selectedBand.id}`);
  }, [selectedBand.id]);

  const handleSaveProjectJson = useCallback(() => {
    const fileStem = `spectrum-id-proyek-${selectedBand.id}`;
    const json = serializeProjectJson({
      input: linkBudgetInput,
      rainPreset,
      obstacles,
      terrainProfile,
    });
    downloadProjectJson(fileStem, json);
    setExportFeedback({
      kind: 'success',
      message: `Snapshot proyek JSON disimpan (${fileStem}.json).`,
    });
  }, [linkBudgetInput, obstacles, rainPreset, selectedBand.id, terrainProfile]);

  const handleLoadProjectJson = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) {
        return;
      }

      if (file.size > MAX_PROJECT_JSON_BYTES) {
        setExportFeedback({
          kind: 'error',
          message: 'Ukuran file JSON melebihi batas maksimum 1 MB.',
        });
        return;
      }

      let rawText = '';
      try {
        rawText = await file.text();
      } catch {
        setExportFeedback({
          kind: 'error',
          message: 'Gagal membaca isi file JSON yang dipilih.',
        });
        return;
      }

      const parsed = parseProjectJson(rawText);
      if (!parsed.ok) {
        setExportFeedback({
          kind: 'error',
          message: parsed.error,
        });
        return;
      }

      const loadedData = parsed.data.data;
      const loadedInput = loadedData.input;
      const loadedBand = SPECTRUM_BANDS.find(
        (band) => band.id === loadedInput.bandId,
      );
      if (!loadedBand) {
        setExportFeedback({
          kind: 'error',
          message: `Pita referensi "${loadedInput.bandId}" tidak ditemukan pada dataset TASFRI 2026.`,
        });
        return;
      }

      const pointsChanged =
        txPoint.lat !== loadedInput.txPoint.lat ||
        txPoint.lon !== loadedInput.txPoint.lon ||
        rxPoint.lat !== loadedInput.rxPoint.lat ||
        rxPoint.lon !== loadedInput.rxPoint.lon;

      setActivePresetId(null);
      setSelectedBandId(loadedBand.id);
      setCustomFreqOverride({
        bandId: loadedBand.id,
        freqMHz: loadedInput.freqMHz,
      });
      setTxPoint(loadedInput.txPoint);
      setRxPoint(loadedInput.rxPoint);
      setTxTowerHeightM(loadedInput.txTowerHeightM);
      setRxTowerHeightM(loadedInput.rxTowerHeightM);
      setObstacles(loadedData.obstacles);
      setLinkParams({
        txPowerDbm: loadedInput.txPowerDbm,
        txAntennaGainDbi: loadedInput.txAntennaGainDbi,
        rxAntennaGainDbi: loadedInput.rxAntennaGainDbi,
        txCableLossDb: loadedInput.txCableLossDb,
        rxCableLossDb: loadedInput.rxCableLossDb,
        bandwidthMHz: loadedInput.bandwidthMHz,
        rxSensitivityDbm: loadedInput.rxSensitivityDbm,
      });
      setRainPreset(loadedData.rainPreset);
      setRainRateMmHr(loadedInput.rainRateMmHr);
      setLiveWeather(null);
      setWeatherStatus('idle');
      setWeatherMessage('');

      if (loadedData.terrainProfile && loadedData.terrainProfile.length >= 2) {
        if (pointsChanged) {
          skipNextTerrainFetchRef.current = true;
        }
        setTerrainProfile(loadedData.terrainProfile);
        setGeoStatus('idle');
        setGeoMessage('Profil elevasi dimuat dari file proyek JSON.');
      }

      pushUrlState('planner', loadedBand.id);
      setExportFeedback({
        kind: 'success',
        message: `Proyek dimuat dari ${file.name} (${loadedBand.shortLabel}).`,
      });
    },
    [pushUrlState, rxPoint, txPoint],
  );

  const handleViewChange = useCallback(
    (nextView: WorkspaceView) => {
      const changed = nextView !== activeView;
      setActiveViewDirectional(nextView);
      pushUrlState(nextView, selectedBandId);
      if (changed) {
        window.scrollTo({ top: 0 });
      }
    },
    [activeView, pushUrlState, selectedBandId, setActiveViewDirectional],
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
      setActiveViewDirectional("spectrum");
      pushUrlState("spectrum", band.id);
      window.scrollTo({ top: 0 });
    },
    [pushUrlState, setActiveViewDirectional],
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
    setActiveViewDirectional("compare");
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
      <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-transparent text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:border focus:border-accent-fill focus:bg-accent-fill focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-accent"
        >
          Lewati ke konten utama
        </a>

        <Header
          activeView={activeView}
          onViewChange={handleViewChange}
          onPrefetchView={handlePrefetchView}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onOpenRegulationInfo={handleOpenRegulationInfo}
          resolvedTheme={resolvedTheme}
          onToggleTheme={toggleTheme}
          searchTriggerRef={searchTriggerRef}
        />

        <motion.main
          id="main-content"
          tabIndex={-1}
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  scale: isOverlayOpen ? 0.985 : 1,
                }
          }
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="w-full flex-1 origin-top focus:outline-none"
        >
          <ErrorBoundary resetKey={activeView}>
          <div className="relative grid w-full grid-cols-1">
          <AnimatePresence initial={false} custom={viewDirection}>
            {activeView === 'spectrum' && (
              <motion.div
                key="spectrum"
                id="workspace-panel-spectrum"
                role="tabpanel"
                aria-labelledby="workspace-tab-spectrum"
                custom={viewDirection}
                variants={workspacePanelVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="col-start-1 row-start-1 w-full will-change-transform"
              >
                <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pt-5 pb-28 sm:px-6 sm:pt-6 md:pb-14 lg:px-8">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0">
                    <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.032em] text-ink sm:text-[30px]">
                      Peta Spektrum TASFRI 2026
                    </h1>
                    <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">
                      Permenkomdigi No. 8 Tahun 2026
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <CompactFilterPopover
                      categoryFilter={categoryFilter}
                      onCategoryChange={setCategoryFilter}
                      licenseFilter={licenseFilter}
                      onLicenseChange={setLicenseFilter}
                      matchedCount={filteredBands.length}
                      totalCount={SPECTRUM_BANDS.length}
                      hasQuery={query.trim().length > 0}
                      onReset={handleResetFilters}
                      onJumpToSearch={() => {
                        const el = document.getElementById(
                          'spectrum-search-input',
                        );
                        el?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'center',
                        });
                        el?.focus({ preventScroll: true });
                      }}
                    />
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

                {/* 2-Column Split: Mini Link Analysis (Map + Fresnel + KPIs) | Calm Band Inspector */}
                <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
                  <div className="min-w-0 lg:col-span-7 xl:col-span-8">
                    <PropagationPreview
                      band={selectedBand}
                      txPoint={txPoint}
                      rxPoint={rxPoint}
                      txTowerHeightM={txTowerHeightM}
                      rxTowerHeightM={rxTowerHeightM}
                      freqMHz={plannerFreqMHz}
                      terrainProfile={terrainProfile}
                      obstacles={obstacles}
                      linkResult={linkBudgetResult}
                      resolvedTheme={resolvedTheme}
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

                {/* Open Hairline Context Band (depth via rhythm, no extra card box) */}
                <section
                  aria-label={`Konteks regulasi dan penggunaan ${selectedBand.shortLabel}`}
                  className="grid grid-cols-1 divide-y divide-border border-t border-b border-border md:grid-cols-2 md:divide-x md:divide-y-0"
                >
                  <div className="space-y-2 py-5 md:pr-8">
                    <h2 className="text-xs font-semibold tracking-tight text-ink">
                      Penggunaan Umum: {selectedBand.shortLabel}
                    </h2>
                    <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-ink-muted marker:text-border-control">
                      {selectedBand.typicalUses.map((use) => (
                        <li key={use}>{use}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-2 py-5 md:pl-8">
                    <h2 className="text-xs font-semibold tracking-tight text-ink">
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

                {/* Below the fold: Compact 1-Row Search/Filter + Scannable Band List */}
                <div className="space-y-4 pt-1">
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
                </div>
              </motion.div>
            )}

            {activeView === 'planner' && (
              <motion.div
                key="planner"
                id="workspace-panel-planner"
                role="tabpanel"
                aria-labelledby="workspace-tab-planner"
                custom={viewDirection}
                variants={workspacePanelVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="col-start-1 row-start-1 w-full will-change-transform"
              >
                <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pt-5 pb-28 sm:px-6 sm:pt-6 md:pb-14 lg:px-8">
                <div className="hidden border-b border-[#1d1d1f] pb-3 print:block">
                  <p className="text-[11px] font-semibold tracking-wider text-[#52525b] uppercase">
                    spectrum-id · Laporan Perencanaan Link RF (TASFRI 2026)
                  </p>
                  <p className="mt-1 text-xl font-semibold text-[#1d1d1f]">
                    {selectedBand.name} ({formatFrequency(plannerFreqMHz)})
                  </p>
                  <p className="rf-num mt-1 text-xs text-[#52525b]">
                    Tx: {txPoint.label ?? 'Tx'} ({txPoint.lat.toFixed(5)},{' '}
                    {txPoint.lon.toFixed(5)}) ke Rx: {rxPoint.label ?? 'Rx'} (
                    {rxPoint.lat.toFixed(5)}, {rxPoint.lon.toFixed(5)}) · Jarak{' '}
                    {linkBudgetResult.distanceKm.toFixed(2)} km
                    {printedAtLabel ? ` · Dicetak: ${printedAtLabel}` : ''}
                  </p>
                </div>

                <div className="space-y-3 no-print">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                      <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.032em] text-ink sm:text-[30px]">
                        Link Planner RF
                      </h1>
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

                    <div
                      role="toolbar"
                      aria-label="Ekspor laporan dan proyek link"
                      className="flex flex-wrap items-center gap-2"
                    >
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleExportCsv}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>CSV</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handlePrintReport}
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>PDF</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleSaveProjectJson}
                      >
                        <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Simpan</span>
                      </Button>
                      <input
                        ref={importFileInputRef}
                        type="file"
                        accept=".json,application/json"
                        onChange={(event) => {
                          void handleLoadProjectJson(event);
                        }}
                        className="sr-only"
                        aria-label="Pilih file proyek JSON untuk dimuat"
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => importFileInputRef.current?.click()}
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Muat JSON</span>
                      </Button>
                    </div>
                  </div>

                  {exportFeedback && (
                    <div
                      role={
                        exportFeedback.kind === 'error' ? 'alert' : 'status'
                      }
                      className={`flex items-start justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs backdrop-blur-md ${
                        exportFeedback.kind === 'error'
                          ? 'bg-red-500/[0.11] text-status-danger-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_3px_14px_-3px_rgba(220,38,38,0.28)] dark:bg-red-400/[0.16] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_4px_14px_-4px_rgba(248,113,113,0.34)]'
                          : 'bg-emerald-500/[0.11] text-status-success-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_3px_14px_-3px_rgba(5,150,105,0.28)] dark:bg-emerald-400/[0.16] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_4px_14px_-4px_rgba(16,185,129,0.34)]'
                      }`}
                    >
                      <p className="leading-relaxed">
                        {exportFeedback.message}
                      </p>
                      <button
                        type="button"
                        onClick={() => setExportFeedback(null)}
                        aria-label="Tutup pesan status ekspor"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent sm:h-7 sm:w-7 dark:hover:bg-white/10"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                <ErrorBoundary
                  fallbackTitle="Peta interaktif tidak dapat dimuat"
                  fallbackDescription="Gunakan input koordinat atau muat ulang bagian peta ini."
                >
                  <Suspense
                    fallback={
                      <div className="surface-sheet flex h-[540px] flex-col justify-between overflow-hidden rounded-2xl p-5">
                        <div className="space-y-2">
                          <div className="h-5 w-52 animate-pulse rounded-lg bg-surface-subtle" />
                          <div className="h-3.5 w-72 animate-pulse rounded-lg bg-surface-subtle/80" />
                        </div>
                        <div className="my-4 flex-1 animate-pulse rounded-xl bg-surface-subtle" />
                        <div className="grid grid-cols-4 gap-3">
                          <div className="h-10 animate-pulse rounded-lg bg-surface-subtle" />
                          <div className="h-10 animate-pulse rounded-lg bg-surface-subtle" />
                          <div className="h-10 animate-pulse rounded-lg bg-surface-subtle" />
                          <div className="h-10 animate-pulse rounded-lg bg-surface-subtle" />
                        </div>
                      </div>
                    }
                  >
                    <LazyMapLinkPicker
                      txPoint={txPoint}
                      rxPoint={rxPoint}
                      txTowerHeightM={txTowerHeightM}
                      rxTowerHeightM={rxTowerHeightM}
                      terrainProfile={terrainProfile}
                      geoStatus={geoStatus}
                      geoMessage={geoMessage}
                      resolvedTheme={resolvedTheme}
                      onTxChange={setTxPoint}
                      onRxChange={setRxPoint}
                      onSwapPoints={handleSwapPlannerPoints}
                    />
                  </Suspense>
                </ErrorBoundary>

                <FresnelProfileCanvas
                  txPoint={txPoint}
                  rxPoint={rxPoint}
                  bandId={selectedBand.id}
                  freqMHz={plannerFreqMHz}
                  txTowerHeightM={txTowerHeightM}
                  rxTowerHeightM={rxTowerHeightM}
                  terrainProfile={terrainProfile}
                  obstacles={obstacles}
                  geoStatus={geoStatus}
                  onTowerHeightsChange={(txH, rxH) => {
                    setTxTowerHeightM(txH);
                    setRxTowerHeightM(rxH);
                  }}
                  onObstaclesChange={setObstacles}
                />

                <section
                  aria-labelledby="planner-fspl-heading"
                  className="surface-sheet rounded-2xl p-5 sm:p-6"
                >
                  <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
                    <h2
                      id="planner-fspl-heading"
                      className="text-base font-semibold tracking-tight text-ink"
                    >
                      Full RF Link Budget &amp; Cuaca Live
                    </h2>
                    <span className="rf-num text-xs text-ink-muted">
                      {formatFrequency(selectedBand.minMHz)} -{' '}
                      {formatFrequency(selectedBand.maxMHz)}
                    </span>
                  </div>
                  <ErrorBoundary fallbackTitle="Kalkulator RF gagal dimuat">
                    <Suspense
                      fallback={
                        <div className="flex h-[320px] items-center justify-center text-sm text-ink-muted">
                          Memuat kalkulator RF &amp; kurva FSPL...
                        </div>
                      }
                    >
                      <LazyRfCalculator
                        selectedBand={selectedBand}
                        presets={PRESET_SCENARIOS}
                        activePresetId={activePresetId}
                        onSelectPreset={handleSelectPreset}
                        linkInput={linkBudgetInput}
                        linkResult={linkBudgetResult}
                        onLinkParamsChange={(patch) => {
                          setActivePresetId(null);
                          setLinkParams((prev) => ({ ...prev, ...patch }));
                        }}
                        onFreqMHzChange={(nextFreq) => {
                          setCustomFreqOverride(
                            nextFreq === null
                              ? null
                              : { bandId: selectedBand.id, freqMHz: nextFreq },
                          );
                        }}
                        onTowerHeightsChange={(txH, rxH) => {
                          setTxTowerHeightM(txH);
                          setRxTowerHeightM(rxH);
                        }}
                        rainPreset={rainPreset}
                        onRainChange={(preset, rate) => {
                          setRainPreset(preset);
                          setRainRateMmHr(rate);
                        }}
                        liveWeather={liveWeather}
                        weatherStatus={weatherStatus}
                        weatherMessage={weatherMessage}
                        onWeatherStateChange={({ weather, status, message }) => {
                          setLiveWeather(weather);
                          setWeatherStatus(status);
                          setWeatherMessage(message);
                        }}
                        txPoint={txPoint}
                        rxPoint={rxPoint}
                      />
                    </Suspense>
                  </ErrorBoundary>
                </section>
                </div>
              </motion.div>
            )}

            {activeView === 'compare' && (
              <motion.div
                key="compare"
                id="workspace-panel-compare"
                role="tabpanel"
                aria-labelledby="workspace-tab-compare"
                custom={viewDirection}
                variants={workspacePanelVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="col-start-1 row-start-1 w-full will-change-transform"
              >
                <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pt-5 pb-28 sm:px-6 sm:pt-6 md:pb-14 lg:px-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.032em] text-ink sm:text-[30px]">
                      Pembanding 2 Pita
                    </h1>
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
                  className="surface-sheet rounded-2xl p-5 sm:p-6"
                >
                  <ErrorBoundary fallbackTitle="Pembanding pita gagal dimuat">
                    <Suspense
                      fallback={
                        <div className="flex h-[360px] items-center justify-center text-sm text-ink-muted">
                          Memuat pembanding pita &amp; grafik ΔFSPL...
                        </div>
                      }
                    >
                      <LazyBandComparator
                        bands={SPECTRUM_BANDS}
                        bandAId={compareBandAId}
                        bandBId={compareBandBId}
                        onBandAChange={setCompareBandAId}
                        onBandBChange={setCompareBandBId}
                        onSwapBands={handleSwapCompareBands}
                      />
                    </Suspense>
                  </ErrorBoundary>
                </section>
                </div>
              </motion.div>
            )}

            {activeView === 'intelligence' && (
              <motion.div
                key="intelligence"
                id="workspace-panel-intelligence"
                role="tabpanel"
                aria-labelledby="workspace-tab-intelligence"
                custom={viewDirection}
                variants={workspacePanelVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="col-start-1 row-start-1 w-full pt-5 pb-28 sm:pt-6 md:pb-14 will-change-transform"
              >
                <div className="mx-auto w-full max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.032em] text-ink sm:text-[30px]">
                      Intelijen RF Indonesia
                    </h1>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsCommandPaletteOpen(true)}
                    >
                      Ganti Pita
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleOpenRegulationInfo}
                    >
                      Sumber Data
                    </Button>
                  </div>
                </div>

                <section
                  aria-labelledby="intel-active-band-heading"
                  className="surface-card flex flex-col gap-3 rounded-xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: selectedCatMeta.hex }}
                      aria-hidden="true"
                    />
                    <h2
                      id="intel-active-band-heading"
                      className="truncate text-sm font-semibold text-ink"
                    >
                      {selectedBand.name}
                    </h2>
                    <Badge variant={selectedBand.category}>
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
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleViewChange('spectrum')}
                    className="shrink-0"
                  >
                    Spesifikasi Pita
                  </Button>
                </section>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <SegmentedControl
                    layoutId="intel-subtab-pill"
                    options={INTELLIGENCE_TAB_OPTIONS}
                    value={intelTab}
                    onChange={handleIntelTabChange}
                    ariaLabel="Pilih tampilan Intelijen RF"
                    size="md"
                  />
                </div>
                </div>

                {/* Full-viewport horizontal slide track for Intelijen RF sub-tabs */}
                <div className="relative mt-6 grid w-full grid-cols-1">
                  <AnimatePresence
                    initial={false}
                    custom={intelDirection}
                  >
                    {intelTab === 'operators' ? (
                      <motion.div
                        key="intel-operators"
                        id="intel-panel-operators"
                        role="tabpanel"
                        aria-labelledby="intel-tab-operators"
                        custom={intelDirection}
                        variants={intelSubtabVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        className="col-start-1 row-start-1 w-full will-change-transform"
                      >
                        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                          <OperatorExplorer
                            operators={TELECOM_OPERATORS}
                            holdings={OPERATOR_SPECTRUM_HOLDINGS}
                            bands={SPECTRUM_BANDS}
                            selectedBand={selectedBand}
                            onSelectBand={handleSelectBand}
                          />
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="intel-devices"
                        id="intel-panel-devices"
                        role="tabpanel"
                        aria-labelledby="intel-tab-devices"
                        custom={intelDirection}
                        variants={intelSubtabVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        className="col-start-1 row-start-1 w-full will-change-transform"
                      >
                        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                          <DeviceExplorer
                            devices={DEVICE_CATALOG}
                            bands={SPECTRUM_BANDS}
                            selectedBand={selectedBand}
                            onSelectBand={handleSelectBand}
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="mx-auto mt-8 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <section
                  aria-labelledby="intel-provenance-heading"
                  className="border-t border-b border-border py-5"
                >
                  <div className="border-b border-border/80 pb-3">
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
                  <div className="divide-y divide-border/80">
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
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
          </ErrorBoundary>
        </motion.main>

        <footer
          id="sumber-regulasi"
          className="mt-auto border-t border-border/80 bg-transparent pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-0 no-print"
        >
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-5 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-medium text-ink">
                Referensi Permenkomdigi Nomor 8 Tahun 2026 (TASFRI 2026) &amp;
                ITU Radio Regulations 2024
              </p>
              <p className="text-xs text-ink-muted">
                Peta:{' '}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  © OpenStreetMap contributors
                </a>{' '}
                · Geocoding, Elevasi &amp; Cuaca:{' '}
                <a
                  href="https://open-meteo.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Open-Meteo
                </a>{' '}
                · Alat referensi edukatif statis, bukan pengganti dokumen resmi
                regulator.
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
          onPrefetchView={handlePrefetchView}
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
