import {
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  LICENSE_TYPE_META,
  SERVICE_CATEGORY_META,
} from "../data/spectrumBands";
import { EASE_SMOOTH, SPRING_MICRO } from "../lib/motion";
import {
  findNearestBands,
  formatFrequency,
  formatRulerTickLabel,
  parseFrequencyInput,
} from "../lib/rfMath";
import type {
  ServiceCategory,
  SpectrumBand,
  SpectrumRegion,
} from "../types/spectrum";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
import {
  SegmentedControl,
  type SegmentedControlOption,
} from "./ui/SegmentedControl";

type AnalyzerScope = "CATEGORY" | "ALL" | SpectrumRegion;

interface ScopeConfig {
  id: Exclude<AnalyzerScope, "CATEGORY">;
  label: string;
  minMHz: number;
  maxMHz: number;
  scale: "log" | "linear";
}

interface ViewDomain {
  minMHz: number;
  maxMHz: number;
}

const CATEGORY_ORDER: readonly ServiceCategory[] = [
  "cellular",
  "class-license",
  "broadcast",
  "satellite",
  "aviation-maritime",
];

const SCOPE_CONFIGS: Record<Exclude<AnalyzerScope, "CATEGORY">, ScopeConfig> = {
  ALL: {
    id: "ALL",
    label: "Semua Pita",
    minMHz: 70,
    maxMHz: 34000,
    scale: "log",
  },
  VHF: {
    id: "VHF",
    label: "VHF",
    minMHz: 80,
    maxMHz: 170,
    scale: "linear",
  },
  UHF: {
    id: "UHF",
    label: "UHF",
    minMHz: 450,
    maxMHz: 2750,
    scale: "linear",
  },
  SHF: {
    id: "SHF",
    label: "SHF",
    minMHz: 3200,
    maxMHz: 31000,
    scale: "log",
  },
  mmWave: {
    id: "mmWave",
    label: "mmWave",
    minMHz: 24000,
    maxMHz: 30500,
    scale: "linear",
  },
};

const SCOPE_OPTIONS: readonly SegmentedControlOption<AnalyzerScope>[] = [
  { value: "CATEGORY", label: "Kategori" },
  { value: "ALL", label: "Semua" },
  { value: "VHF", label: "VHF" },
  { value: "UHF", label: "UHF" },
  { value: "SHF", label: "SHF" },
  { value: "mmWave", label: "mmWave" },
];

const LOG_MAJOR_LADDER_MHZ = [
  50, 70, 100, 150, 200, 300, 400, 500, 700, 1000, 1500, 2000, 2400, 3000, 4000,
  5000, 6000, 7000, 10000, 15000, 20000, 25000, 30000, 35000,
] as const;

const BAR_COUNT = 190;
const SVG_W = 1000;
const SVG_H = 196;
const BASE_Y = 188;
const MAX_BAR_HEIGHT = BASE_Y - 28;
const LANE_COUNT = 4;

function projectFrequencyPct(
  freqMHz: number,
  domain: ViewDomain,
  scale: "log" | "linear",
): number {
  const safeMin = Math.max(0.1, domain.minMHz);
  const safeMax = Math.max(safeMin + 0.1, domain.maxMHz);
  if (scale === "log") {
    const safeFreq = Math.max(0.1, freqMHz);
    const logMin = Math.log10(safeMin);
    const logMax = Math.log10(safeMax);
    return ((Math.log10(safeFreq) - logMin) / (logMax - logMin)) * 100;
  }
  return ((freqMHz - safeMin) / (safeMax - safeMin)) * 100;
}

function getCategoryDomainConfig(bands: readonly SpectrumBand[]): {
  domain: ViewDomain;
  scale: "log" | "linear";
} {
  if (bands.length === 0) {
    return { domain: { minMHz: 70, maxMHz: 34000 }, scale: "log" };
  }
  let minMHz = Infinity;
  let maxMHz = -Infinity;
  for (const b of bands) {
    if (b.minMHz < minMHz) minMHz = b.minMHz;
    if (b.maxMHz > maxMHz) maxMHz = b.maxMHz;
  }
  const ratio = maxMHz / Math.max(1, minMHz);
  if (ratio > 3.2) {
    const logMin = Math.log10(Math.max(1, minMHz));
    const logMax = Math.log10(maxMHz);
    const logPad = Math.max(0.08, (logMax - logMin) * 0.12);
    return {
      domain: {
        minMHz: Math.max(1, Math.pow(10, logMin - logPad)),
        maxMHz: Math.pow(10, logMax + logPad),
      },
      scale: "log",
    };
  }
  const span = Math.max(maxMHz - minMHz, minMHz * 0.08);
  const pad = span * 0.14;
  return {
    domain: {
      minMHz: Math.max(1, minMHz - pad),
      maxMHz: maxMHz + pad,
    },
    scale: "linear",
  };
}

function getZoomTargetDomain(band: SpectrumBand): ViewDomain {
  const bw = Math.max(band.maxMHz - band.minMHz, band.minMHz * 0.015);
  const pad = bw * 0.85;
  return {
    minMHz: Math.max(1, band.minMHz - pad),
    maxMHz: band.maxMHz + pad,
  };
}

function computeZoomFactor(
  full: ViewDomain,
  current: ViewDomain,
  scale: "log" | "linear",
): number {
  if (scale === "log") {
    const fullSpan =
      Math.log10(Math.max(1, full.maxMHz)) -
      Math.log10(Math.max(1, full.minMHz));
    const curSpan = Math.max(
      0.0001,
      Math.log10(Math.max(1, current.maxMHz)) -
        Math.log10(Math.max(1, current.minMHz)),
    );
    return Math.max(1, fullSpan / curSpan);
  }
  const fullSpan = full.maxMHz - full.minMHz;
  const curSpan = Math.max(0.01, current.maxMHz - current.minMHz);
  return Math.max(1, fullSpan / curSpan);
}

function formatDomainSpan(minMHz: number, maxMHz: number): string {
  const span = maxMHz - minMHz;
  return `${formatRulerTickLabel(minMHz, span)} - ${formatRulerTickLabel(maxMHz, span)}`;
}

interface RulerMajorTick {
  freqMHz: number;
  posPct: number;
  label: string;
}

interface RulerMinorTick {
  freqMHz: number;
  posPct: number;
}

function generateDynamicRuler(
  domain: ViewDomain,
  scale: "log" | "linear",
): { majors: RulerMajorTick[]; minors: RulerMinorTick[] } {
  const { minMHz, maxMHz } = domain;
  const span = Math.max(0.1, maxMHz - minMHz);
  const ratio = maxMHz / Math.max(0.1, minMHz);

  const majors: RulerMajorTick[] = [];
  const minors: RulerMinorTick[] = [];

  if (scale === "log" && ratio > 2.6) {
    let lastPct = -20;
    for (const freq of LOG_MAJOR_LADDER_MHZ) {
      if (freq < minMHz || freq > maxMHz) {
        continue;
      }
      const posPct = projectFrequencyPct(freq, domain, "log");
      if (posPct < 1 || posPct > 99) {
        continue;
      }
      if (posPct - lastPct >= 10.5) {
        majors.push({
          freqMHz: freq,
          posPct,
          label: formatRulerTickLabel(freq, span),
        });
        lastPct = posPct;
      }
    }

    const minDecade = Math.floor(Math.log10(Math.max(1, minMHz)));
    const maxDecade = Math.ceil(Math.log10(maxMHz));
    for (let dec = minDecade; dec <= maxDecade; dec += 1) {
      const base = Math.pow(10, dec);
      for (let m = 1; m <= 9; m += 1) {
        const freq = m * base;
        if (freq < minMHz || freq > maxMHz) {
          continue;
        }
        const posPct = projectFrequencyPct(freq, domain, "log");
        if (posPct >= 0 && posPct <= 100) {
          minors.push({ freqMHz: freq, posPct });
        }
      }
    }
    return { majors, minors };
  }

  const rawStep = span / 6.5;
  const magnitude = Math.pow(
    10,
    Math.floor(Math.log10(Math.max(0.001, rawStep))),
  );
  const normalized = rawStep / magnitude;
  const niceBase =
    normalized <= 1.2
      ? 1
      : normalized <= 2.2
        ? 2
        : normalized <= 3.5
          ? 2.5
          : normalized <= 7
            ? 5
            : 10;
  const majorStep = niceBase * magnitude;
  const minorStep = majorStep / 5;

  const firstMajor = Math.ceil(minMHz / majorStep) * majorStep;
  let lastMajorPct = -20;
  for (
    let freq = firstMajor;
    freq <= maxMHz + majorStep * 0.001;
    freq += majorStep
  ) {
    const roundedFreq = Math.round(freq * 1000) / 1000;
    if (roundedFreq < minMHz || roundedFreq > maxMHz) {
      continue;
    }
    const posPct = projectFrequencyPct(roundedFreq, domain, scale);
    if (posPct < 1.5 || posPct > 98.5) {
      continue;
    }
    if (posPct - lastMajorPct >= 9.5) {
      majors.push({
        freqMHz: roundedFreq,
        posPct,
        label: formatRulerTickLabel(roundedFreq, span),
      });
      lastMajorPct = posPct;
    }
  }

  const firstMinor = Math.ceil(minMHz / minorStep) * minorStep;
  let minorGuard = 0;
  for (
    let freq = firstMinor;
    freq <= maxMHz + minorStep * 0.001 && minorGuard < 80;
    freq += minorStep, minorGuard += 1
  ) {
    const roundedFreq = Math.round(freq * 1000) / 1000;
    if (roundedFreq < minMHz || roundedFreq > maxMHz) {
      continue;
    }
    const posPct = projectFrequencyPct(roundedFreq, domain, scale);
    if (posPct >= 0 && posPct <= 100) {
      minors.push({ freqMHz: roundedFreq, posPct });
    }
  }

  return { majors, minors };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function pseudoNoise(index: number): number {
  const x = Math.sin(index * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
}

interface PositionedBand {
  band: SpectrumBand;
  rawLeftPct: number;
  rawRightPct: number;
  rawCenterPct: number;
  pillLeftPct: number;
  pillWidthPct: number;
  lane: number;
  title: string;
  subtitle: string;
  tintHex: string;
}

function layoutBandsInViewport(
  bands: readonly SpectrumBand[],
  domain: ViewDomain,
  scale: "log" | "linear",
  isBandZoomed: boolean,
): PositionedBand[] {
  const minPillWidth = isBandZoomed ? 14 : 9.4;

  const projected = bands
    .map((band) => {
      const rawLeftPct = projectFrequencyPct(band.minMHz, domain, scale);
      const rawRightPct = projectFrequencyPct(band.maxMHz, domain, scale);
      if (rawRightPct < -12 || rawLeftPct > 112) {
        return null;
      }

      const clampedLeft = Math.max(0, Math.min(100, rawLeftPct));
      const clampedRight = Math.max(0, Math.min(100, rawRightPct));
      const visibleSpan = Math.max(0, clampedRight - clampedLeft);
      const rawCenterPct = (rawLeftPct + rawRightPct) / 2;

      const pillWidthPct = Math.min(48, Math.max(visibleSpan, minPillWidth));
      const idealLeft = rawCenterPct - pillWidthPct / 2;
      const pillLeftPct = Math.max(
        0.5,
        Math.min(99.5 - pillWidthPct, idealLeft),
      );

      const catMeta = SERVICE_CATEGORY_META[band.category];

      return {
        band,
        rawLeftPct,
        rawRightPct,
        rawCenterPct,
        pillLeftPct,
        pillWidthPct,
        endPct: pillLeftPct + pillWidthPct,
        title: band.shortLabel,
        subtitle: band.band3gpp ?? band.duplexMode,
        tintHex: catMeta.hex,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.pillLeftPct - b.pillLeftPct);

  const laneEnds = new Array<number>(LANE_COUNT).fill(-10);
  const result: PositionedBand[] = [];

  for (const item of projected) {
    let chosenLane = laneEnds.findIndex((end) => end + 1.8 <= item.pillLeftPct);
    if (chosenLane === -1) {
      let minEnd = laneEnds[0];
      chosenLane = 0;
      for (let i = 1; i < laneEnds.length; i += 1) {
        if (laneEnds[i] < minEnd) {
          minEnd = laneEnds[i];
          chosenLane = i;
        }
      }
    }
    laneEnds[chosenLane] = item.endPct;
    result.push({
      band: item.band,
      rawLeftPct: item.rawLeftPct,
      rawRightPct: item.rawRightPct,
      rawCenterPct: item.rawCenterPct,
      pillLeftPct: item.pillLeftPct,
      pillWidthPct: item.pillWidthPct,
      lane: chosenLane,
      title: item.title,
      subtitle: item.subtitle,
      tintHex: item.tintHex,
    });
  }

  return result;
}

interface FftBar {
  x: number;
  scaleY: number;
  selectedWeight: number;
  opacity: number;
  isSelectedPeak: boolean;
}

function bandEnvelopeWeight(
  tPct: number,
  rawLeftPct: number,
  rawRightPct: number,
  minHalfSpanPct: number,
): number {
  const rawSpan = Math.max(0, rawRightPct - rawLeftPct);
  const center = (rawLeftPct + rawRightPct) / 2;
  const halfSpan = Math.max(minHalfSpanPct, rawSpan / 2);
  const dist = Math.abs(tPct - center);

  // Strictly contain carrier energy within the allocated band boundaries
  if (dist > halfSpan) {
    return 0;
  }

  const normalized = dist / halfSpan; // 0 at center, 1 at exact boundary edge
  if (rawSpan > 4) {
    // Flat-top OFDM-like passband with smooth cosine roll-off near edges
    if (normalized <= 0.78) {
      return 1;
    }
    const edgeT = (normalized - 0.78) / 0.22;
    return 0.5 * (1 + Math.cos(Math.PI * edgeT));
  }

  // Smooth bell strictly bounded to [center - halfSpan, center + halfSpan]
  return 0.5 * (1 + Math.cos(Math.PI * normalized));
}

function buildFftBars(
  positioned: readonly PositionedBand[],
  selectedBandId: string | null,
  matchedBandIds: ReadonlySet<string>,
  isFilterActive: boolean,
): FftBar[] {
  const bars: FftBar[] = [];
  const step = SVG_W / BAR_COUNT;
  const activeItem =
    positioned.find((item) => item.band.id === selectedBandId) ?? null;

  for (let i = 0; i < BAR_COUNT; i += 1) {
    const tPct = ((i + 0.5) / BAR_COUNT) * 100;
    const x = (i + 0.5) * step;
    const jitter = pseudoNoise(i);
    const jitterAlt = pseudoNoise(i + 97);

    let ambientEnergy = 0.032 + jitter * 0.04;
    let ambientBellPeak = 0;

    for (const item of positioned) {
      if (item.band.id === selectedBandId) {
        continue;
      }
      const isMatched = !isFilterActive || matchedBandIds.has(item.band.id);
      const env = bandEnvelopeWeight(
        tPct,
        item.rawLeftPct,
        item.rawRightPct,
        0.55,
      );
      const amp = isMatched ? 0.21 : 0.08;
      ambientEnergy += env * (amp * (0.72 + jitter * 0.42));
      if (env > ambientBellPeak) {
        ambientBellPeak = env;
      }
    }

    let selectedWeight = 0;
    let activeEnergy = 0;

    if (activeItem) {
      const env = bandEnvelopeWeight(
        tPct,
        activeItem.rawLeftPct,
        activeItem.rawRightPct,
        0.6,
      );
      if (env > 0.04) {
        selectedWeight = env;
        const subcarrierRipple = 0.8 + jitterAlt * 0.26;
        activeEnergy = env * (0.74 * subcarrierRipple);
      }
    }

    const totalEnergy = ambientEnergy + activeEnergy;
    const height = Math.max(
      4,
      Math.min(MAX_BAR_HEIGHT, totalEnergy * MAX_BAR_HEIGHT),
    );
    const scaleY = height / MAX_BAR_HEIGHT;
    const isSelectedPeak = selectedWeight > 0.14;
    const opacity = isSelectedPeak
      ? 0.34 + selectedWeight * 0.64
      : 0.09 + ambientBellPeak * 0.11;

    bars.push({ x, scaleY, selectedWeight, opacity, isSelectedPeak });
  }

  return bars;
}

const AMBIENT_CATEGORY_BARS = Array.from({ length: 120 }, (_, i) => {
  const n = pseudoNoise(i * 3 + 7);
  const wave = Math.sin((i / 120) * Math.PI * 5) * 0.5 + 0.5;
  return {
    x: ((i + 0.5) / 120) * SVG_W,
    scaleY: 0.08 + wave * 0.18 + n * 0.14,
  };
});

export interface SpectrumHeroAnalyzerProps {
  allBands: readonly SpectrumBand[];
  matchedBandIds: ReadonlySet<string>;
  isFilterActive: boolean;
  selectedBandId: string | null;
  onSelectBand: (band: SpectrumBand) => void;
}

export function SpectrumHeroAnalyzer({
  allBands,
  matchedBandIds,
  isFilterActive,
  selectedBandId,
  onSelectBand,
}: SpectrumHeroAnalyzerProps) {
  const svgUid = useId().replace(/:/g, "");
  const activeBarGradId = `spectrum-bar-grad-${svgUid}`;
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [scope, setScope] = useState<AnalyzerScope>("CATEGORY");
  const [activeCategory, setActiveCategory] = useState<ServiceCategory | null>(
    null,
  );
  const [zoomedBandId, setZoomedBandId] = useState<string | null>(null);

  const selectedBand =
    allBands.find((band) => band.id === selectedBandId) ?? allBands[0];

  const isCategoryOverview = scope === "CATEGORY" && activeCategory === null;

  const categorySummaries = useMemo(() => {
    return CATEGORY_ORDER.map((catId) => {
      const bands = allBands.filter((b) => b.category === catId);
      const matchedCount = isFilterActive
        ? bands.filter((b) => matchedBandIds.has(b.id)).length
        : bands.length;
      const minMHz = bands.reduce(
        (acc, b) => Math.min(acc, b.minMHz),
        Infinity,
      );
      const maxMHz = bands.reduce(
        (acc, b) => Math.max(acc, b.maxMHz),
        -Infinity,
      );
      const meta = SERVICE_CATEGORY_META[catId];
      return {
        id: catId,
        meta,
        bands,
        totalCount: bands.length,
        matchedCount,
        minMHz: Number.isFinite(minMHz) ? minMHz : 0,
        maxMHz: Number.isFinite(maxMHz) ? maxMHz : 0,
        hasSelectedBand: selectedBand?.category === catId,
      };
    });
  }, [allBands, isFilterActive, matchedBandIds, selectedBand?.category]);

  const activeCategoryBands = useMemo(() => {
    if (!activeCategory) {
      return [];
    }
    return allBands.filter((b) => b.category === activeCategory);
  }, [activeCategory, allBands]);

  const baseScaleConfig = useMemo<{
    domain: ViewDomain;
    scale: "log" | "linear";
    label: string;
  }>(() => {
    if (scope === "CATEGORY") {
      if (activeCategory) {
        const catCfg = getCategoryDomainConfig(activeCategoryBands);
        return {
          domain: catCfg.domain,
          scale: catCfg.scale,
          label: SERVICE_CATEGORY_META[activeCategory].shortLabel,
        };
      }
      return {
        domain: { minMHz: 70, maxMHz: 34000 },
        scale: "log",
        label: "Kategori",
      };
    }
    const cfg = SCOPE_CONFIGS[scope];
    return {
      domain: { minMHz: cfg.minMHz, maxMHz: cfg.maxMHz },
      scale: cfg.scale,
      label: cfg.label,
    };
  }, [activeCategory, activeCategoryBands, scope]);

  const effectiveZoomedBand =
    !isCategoryOverview &&
    zoomedBandId !== null &&
    zoomedBandId === selectedBandId &&
    selectedBand !== undefined
      ? selectedBand
      : null;
  const isBandZoomed = effectiveZoomedBand !== null;

  const targetDomain = useMemo<ViewDomain>(
    () =>
      effectiveZoomedBand
        ? getZoomTargetDomain(effectiveZoomedBand)
        : baseScaleConfig.domain,
    [baseScaleConfig.domain, effectiveZoomedBand],
  );

  const [viewDomain, setViewDomain] = useState<ViewDomain>(targetDomain);
  const viewDomainRef = useRef<ViewDomain>(targetDomain);

  // Commit targetDomain once per scope/zoom change instead of churning ~30 React renders per animation.
  useEffect(() => {
    const start = viewDomainRef.current;
    const end = targetDomain;
    if (
      Math.abs(start.minMHz - end.minMHz) < 0.01 &&
      Math.abs(start.maxMHz - end.maxMHz) < 0.01
    ) {
      return;
    }
    viewDomainRef.current = end;
    setViewDomain(end);
  }, [targetDomain]);

  // Escape steps back cleanly: Band Zoom -> Category Scale -> Category Blocks
  useEffect(() => {
    if (isCategoryOverview && !isBandZoomed) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      if (isBandZoomed) {
        setZoomedBandId(null);
      } else if (scope === "CATEGORY" && activeCategory !== null) {
        setActiveCategory(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeCategory, isBandZoomed, isCategoryOverview, scope]);

  const visibleScopeBands = useMemo<readonly SpectrumBand[]>(() => {
    if (scope === "CATEGORY") {
      return activeCategoryBands;
    }
    if (scope === "ALL") {
      return allBands;
    }
    return allBands.filter((band) => band.region === scope);
  }, [activeCategoryBands, allBands, scope]);

  const positionedBands = useMemo(
    () =>
      isCategoryOverview
        ? []
        : layoutBandsInViewport(
            visibleScopeBands,
            viewDomain,
            baseScaleConfig.scale,
            isBandZoomed,
          ),
    [
      baseScaleConfig.scale,
      isBandZoomed,
      isCategoryOverview,
      viewDomain,
      visibleScopeBands,
    ],
  );

  const activePositioned = useMemo(
    () =>
      positionedBands.find((item) => item.band.id === selectedBandId) ?? null,
    [positionedBands, selectedBandId],
  );

  const fftBars = useMemo(
    () =>
      isCategoryOverview
        ? []
        : buildFftBars(
            positionedBands,
            selectedBandId,
            matchedBandIds,
            isFilterActive,
          ),
    [
      isCategoryOverview,
      isFilterActive,
      matchedBandIds,
      positionedBands,
      selectedBandId,
    ],
  );

  const { majors: rulerMajors, minors: rulerMinors } = useMemo(
    () =>
      isCategoryOverview
        ? { majors: [], minors: [] }
        : generateDynamicRuler(viewDomain, baseScaleConfig.scale),
    [baseScaleConfig.scale, isCategoryOverview, viewDomain],
  );

  const zoomFactor = useMemo(
    () =>
      computeZoomFactor(
        baseScaleConfig.domain,
        viewDomain,
        baseScaleConfig.scale,
      ),
    [baseScaleConfig.domain, baseScaleConfig.scale, viewDomain],
  );

  const handleScopeChange = (nextScope: AnalyzerScope) => {
    setZoomedBandId(null);
    if (nextScope === "CATEGORY") {
      setActiveCategory(null);
    }
    setScope(nextScope);
  };

  const handleSelectCategoryBlock = (catId: ServiceCategory) => {
    const catBands = allBands.filter((b) => b.category === catId);
    const catCfg = getCategoryDomainConfig(catBands);
    // Prime viewDomain directly to the category span so the ruler opens cleanly at the exact scale
    viewDomainRef.current = catCfg.domain;
    setViewDomain(catCfg.domain);
    setZoomedBandId(null);
    setActiveCategory(catId);

    if (selectedBand?.category !== catId && catBands.length > 0) {
      const preferred =
        catBands.find((b) => !isFilterActive || matchedBandIds.has(b.id)) ??
        catBands[0];
      onSelectBand(preferred);
    }
  };

  const handleSelectBandChip = (band: SpectrumBand) => {
    onSelectBand(band);
    // Keep the ruler domain stable while browsing bands so the FFT trace glides smoothly without blinking.
    if (isBandZoomed && effectiveZoomedBand?.id !== band.id) {
      setZoomedBandId(null);
    }
  };

  const handleToggleZoomBand = (band: SpectrumBand) => {
    onSelectBand(band);
    if (effectiveZoomedBand?.id === band.id) {
      setZoomedBandId(null);
    } else {
      setZoomedBandId(band.id);
    }
  };

  const activeRawLeft = activePositioned
    ? Math.max(0, activePositioned.rawLeftPct)
    : 0;
  const activeRawRight = activePositioned
    ? Math.min(100, activePositioned.rawRightPct)
    : 0;
  const activeRawWidth = Math.max(0, activeRawRight - activeRawLeft);
  const activeSpanWidth = Math.min(100, Math.max(1.2, activeRawWidth));
  const activeSpanLeft = activePositioned
    ? activeRawWidth >= activeSpanWidth
      ? activeRawLeft
      : Math.max(
          0,
          Math.min(
            100 - activeSpanWidth,
            activePositioned.rawCenterPct - activeSpanWidth / 2,
          ),
        )
    : 0;
  const baselineBottomPct = ((SVG_H - BASE_Y) / SVG_H) * 100;

  return (
    <section
      aria-labelledby="spectrum-analyzer-heading"
      className="surface-hero overflow-hidden rounded-2xl"
    >
      <h2 id="spectrum-analyzer-heading" className="sr-only">
        Spectrum Analyzer Frekuensi Radio
      </h2>

      {/* Adaptive Liquid Glass Instrument Readout Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] px-4 py-2.5 sm:px-5 dark:border-white/[0.08]">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
          {isCategoryOverview ? (
            <>
              <span className="font-semibold text-ink">
                Kategori Dinas Radio
              </span>
              <span className="text-ink-muted/70">·</span>
              <span className="rf-num text-ink-muted">
                {CATEGORY_ORDER.length} kategori · {allBands.length} pita
              </span>
            </>
          ) : (
            <>
              {scope === "CATEGORY" && activeCategory && (
                <button
                  type="button"
                  onMouseDown={(event) => {
                    if (event.button === 0) {
                      event.preventDefault();
                    }
                  }}
                  onClick={() => {
                    setZoomedBandId(null);
                    setActiveCategory(null);
                  }}
                  aria-label="Kembali ke blok kategori spektrum"
                  className="surface-control inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink transition-[background-color,transform] hover:bg-white/95 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent sm:min-h-[30px] dark:hover:bg-white/[0.16]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kategori</span>
                </button>
              )}
              <span className="font-semibold text-ink">
                {baseScaleConfig.label}
              </span>
              <span className="text-ink-muted/70">·</span>
              <span className="rf-num font-medium text-ink-muted">
                {formatDomainSpan(viewDomain.minMHz, viewDomain.maxMHz)}
              </span>
              {isBandZoomed && (
                <span className="rf-num inline-flex items-center rounded-full bg-accent-soft/85 px-2 py-0.5 text-[11px] font-semibold text-accent-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:bg-[#38bdf8]/15 dark:text-[#7dd3fc] dark:shadow-none">
                  Zoom {zoomFactor.toFixed(1).replace(".", ",")}×
                </span>
              )}
            </>
          )}
        </div>

      </div>

      {/* Recessed Translucent Liquid Glass RF Stage (zero mode="wait" blank flicker) */}
      <div className="instrument-stage relative overflow-hidden">
          {isCategoryOverview ? (
            <motion.div
              key="category-blocks-overview"
              initial={false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.16, ease: EASE_SMOOTH }}
              className="relative px-3.5 py-4 sm:px-5 sm:py-5"
            >
              {/* Subtle ambient spectrum silhouette behind category overview */}
              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full opacity-55"
              >
                {AMBIENT_CATEGORY_BARS.map((bar, index) => (
                  <rect
                    key={index}
                    x={bar.x - 1}
                    y={BASE_Y - MAX_BAR_HEIGHT}
                    width={2}
                    height={MAX_BAR_HEIGHT}
                    rx={1}
                    fill="var(--color-fft-idle)"
                    style={{
                      transformOrigin: `${bar.x}px ${BASE_Y}px`,
                      transform: `scaleY(${bar.scaleY})`,
                      opacity: 0.16,
                    }}
                  />
                ))}
              </svg>

              <div
                role="group"
                aria-label="Blok kategori spektrum frekuensi radio TASFRI 2026"
                className="relative z-10 grid grid-cols-2 gap-2.5 sm:grid-cols-6 lg:grid-cols-5"
              >
                {categorySummaries.map((cat, idx) => {
                  const isDimmed = isFilterActive && cat.matchedCount === 0;
                  const sharePct = Math.round(
                    (cat.totalCount / Math.max(1, allBands.length)) * 100,
                  );
                  const spanClass =
                    idx === 4
                      ? "col-span-2 sm:col-span-3 lg:col-span-1"
                      : idx === 3
                        ? "col-span-1 sm:col-span-3 lg:col-span-1"
                        : "col-span-1 sm:col-span-2 lg:col-span-1";
                  return (
                    <motion.button
                      key={cat.id}
                      type="button"
                      onMouseDown={(event) => {
                        if (event.button === 0) {
                          event.preventDefault();
                        }
                      }}
                      onClick={() => handleSelectCategoryBlock(cat.id)}
                      whileTap={
                        prefersReducedMotion ? undefined : { scale: 0.985 }
                      }
                      transition={SPRING_MICRO}
                      aria-label={`Buka skala frekuensi kategori ${cat.meta.label}, ${cat.totalCount} pita (${formatFrequency(cat.minMHz)} sampai ${formatFrequency(cat.maxMHz)})`}
                      style={{
                        boxShadow: cat.hasSelectedBand
                          ? `inset 0 1px 0 rgba(255,255,255,0.9), 0 4px 16px -4px ${hexToRgba(cat.meta.hex, 0.38)}, 0 14px 28px -12px ${hexToRgba(cat.meta.hex, 0.28)}`
                          : undefined,
                      }}
                      className={`group relative flex min-h-[86px] flex-col justify-between overflow-hidden rounded-xl px-3.5 py-3 text-left transition-all duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[104px] ${spanClass} ${
                        cat.hasSelectedBand
                          ? 'bg-white/82 text-ink backdrop-blur-md dark:bg-[#13263d]/78 dark:text-[#f1f5f9]'
                          : 'bg-white/55 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_4px_14px_-8px_rgba(13,19,32,0.16)] backdrop-blur-md hover:bg-white/75 dark:bg-white/[0.06] dark:text-[#f1f5f9] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] dark:hover:bg-white/[0.11]'
                      } ${isDimmed ? 'opacity-40' : 'opacity-100'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[13px] leading-snug font-semibold sm:text-sm">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: cat.meta.hex }}
                          />
                          <span>{cat.meta.shortLabel}</span>
                        </span>
                      </div>

                      <div className="mt-2.5 space-y-1.5">
                        <p className="rf-num text-[11px] font-medium text-ink/80 dark:text-[#cbd5e1]">
                          {formatFrequency(cat.minMHz)} -{" "}
                          {formatFrequency(cat.maxMHz)}
                        </p>
                        <div className="space-y-1">
                          <div
                            aria-hidden="true"
                            className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/12"
                          >
                            <span
                              className="block h-full rounded-full"
                              style={{
                                width: `${Math.max(8, sharePct)}%`,
                                backgroundColor: cat.meta.hex,
                              }}
                            />
                          </div>
                          <span className="rf-num block text-[11px] text-ink-muted dark:text-[#9fb0c6]">
                            {isFilterActive
                              ? `${cat.matchedCount}/${cat.totalCount} pita`
                              : `${cat.totalCount} pita · ${sharePct}%`}
                          </span>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={`scale-stage-${scope}-${activeCategory ?? "all"}`}
              initial={false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.16, ease: EASE_SMOOTH }}
              role="region"
              aria-label="Peta spektrum interaktif Dual-Deck bebas tumpang tindih"
            >
              {/* Deck A: Unobstructed True-Scale RF Analyzer Display + Pinned Active Readout */}
              <div className="px-4 pt-3 sm:px-5">
                {/* Single Floating Dark-Glass Readout Pill pinned outside horizontal scroll */}
                {selectedBand && (
                  <div className="mb-2.5 flex min-h-[44px] flex-wrap items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/66 px-3.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_14px_-6px_rgba(13,19,32,0.14)] backdrop-blur-md dark:border-white/16 dark:bg-[#0e1b2d]/68 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_18px_rgba(0,0,0,0.35)]">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            SERVICE_CATEGORY_META[selectedBand.category].hex,
                        }}
                      />
                      <span className="font-semibold text-ink">
                        {selectedBand.shortLabel}
                      </span>
                      {selectedBand.band3gpp && (
                        <span className="rf-num text-[11px] text-ink-muted">
                          {selectedBand.band3gpp}
                        </span>
                      )}
                      <span className="text-ink-muted/60">·</span>
                      <span className="rf-num font-semibold text-accent-ink dark:text-[#7dd3fc]">
                        {formatFrequency(selectedBand.minMHz)} -{" "}
                        {formatFrequency(selectedBand.maxMHz)}
                      </span>
                      <span className="rf-num text-[11px] text-ink-muted">
                        BW {formatFrequency(selectedBand.bandwidthMHz)} ·{" "}
                        {selectedBand.duplexMode}
                      </span>
                    </div>

                    <button
                      type="button"
                      onMouseDown={(event) => {
                        if (event.button === 0) {
                          event.preventDefault();
                        }
                      }}
                      onClick={() => handleToggleZoomBand(selectedBand)}
                      className="inline-flex min-h-[30px] shrink-0 items-center gap-1.5 rounded-lg bg-white/80 px-2.5 text-[11px] font-semibold text-accent-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_10px_-2px_rgba(0,98,214,0.28)] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:bg-[#38bdf8]/16 dark:text-[#bae6fd] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_10px_-2px_rgba(56,189,248,0.3)] dark:hover:bg-[#38bdf8]/26"
                    >
                      {effectiveZoomedBand?.id === selectedBand.id ? (
                        <>
                          <ZoomOut className="h-3 w-3" aria-hidden="true" />
                          <span>Reset Zoom</span>
                        </>
                      ) : (
                        <>
                          <ZoomIn className="h-3 w-3" aria-hidden="true" />
                          <span>Fokus Kanal</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <div className="relative min-w-[680px] px-4 pb-0 sm:px-5">
                  {/* Dynamic Top Frequency Ruler */}
                  <div aria-hidden="true" className="relative select-none">
                    <div className="relative h-4 w-full overflow-hidden">
                      {rulerMajors.map((tick) => {
                        const isNearActive =
                          activePositioned !== null &&
                          tick.posPct >= activePositioned.rawLeftPct - 4 &&
                          tick.posPct <= activePositioned.rawRightPct + 4;
                        const translateClass =
                          tick.posPct < 5
                            ? "translate-x-0"
                            : tick.posPct > 95
                              ? "-translate-x-full"
                              : "-translate-x-1/2";
                        return (
                          <span
                            key={tick.freqMHz}
                            style={{ left: `${tick.posPct}%` }}
                            className={`rf-num absolute top-0 text-[11px] leading-none whitespace-nowrap ${translateClass} ${
                              isNearActive
                                ? 'font-semibold text-accent-ink dark:text-[#7dd3fc]'
                                : 'text-ink-muted'
                            }`}
                          >
                            {tick.label}
                          </span>
                        );
                      })}
                    </div>

                    {/* Ruler Tick Track + Active Band Frequency Span Bar */}
                    <div className="relative mt-1.5 h-3 w-full overflow-hidden border-t border-black/15 dark:border-slate-400/30">
                      {rulerMinors.map((tick) => (
                        <span
                          key={`m-${tick.freqMHz}`}
                          style={{ left: `${tick.posPct}%` }}
                          className="absolute top-0 h-1.5 w-px -translate-x-1/2 bg-black/15 dark:bg-slate-400/30"
                        />
                      ))}
                      {rulerMajors.map((tick) => (
                        <span
                          key={`M-${tick.freqMHz}`}
                          style={{ left: `${tick.posPct}%` }}
                          className="absolute top-0 h-2.5 w-px -translate-x-1/2 bg-black/35 dark:bg-slate-300/65"
                        />
                      ))}
                      {activePositioned && (
                        <span
                          style={{
                            left: `${activeSpanLeft}%`,
                            width: `${activeSpanWidth}%`,
                          }}
                          className="absolute top-0 h-[3px] rounded-full bg-accent dark:bg-[#38bdf8] transition-[left,width] duration-250 ease-out"
                        />
                      )}
                    </div>
                  </div>

                  {/* Unobstructed Waveform Display (zero stacked text pills inside SVG) */}
                  <div
                    aria-hidden="true"
                    className="relative h-[160px] w-full overflow-hidden select-none"
                  >
                    {/* Calibrated horizontal graticule lines */}
                    <div className="pointer-events-none absolute inset-0">
                      {[25, 50, 75].map((pct) => (
                        <span
                          key={pct}
                          style={{ top: `${pct}%` }}
                          className="absolute inset-x-0 h-px border-t border-dashed border-black/[0.07] dark:border-slate-400/14"
                        />
                      ))}
                    </div>

                    {/* Active Vertical Highlight Beam anchored to true frequency span and clipped at baseline */}
                    {activePositioned && (
                      <div
                        style={{
                          left: `${activeSpanLeft}%`,
                          width: `${activeSpanWidth}%`,
                          top: 0,
                          bottom: `${baselineBottomPct}%`,
                          background:
                            'linear-gradient(180deg, var(--color-fft-beam) 0%, transparent 100%)',
                        }}
                        className="pointer-events-none absolute transition-[left,width] duration-250 ease-out"
                      >
                        {activeSpanWidth >= 3.5 ? (
                          <>
                            <span
                              style={{
                                backgroundColor: 'var(--color-fft-beam-edge)',
                              }}
                              className="absolute top-0 bottom-0 left-0 w-px opacity-75"
                            />
                            <span
                              style={{
                                backgroundColor: 'var(--color-fft-beam-edge)',
                              }}
                              className="absolute top-0 bottom-0 right-0 w-px opacity-75"
                            />
                          </>
                        ) : (
                          <span
                            style={{
                              backgroundColor: 'var(--color-fft-beam-edge)',
                            }}
                            className="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2 opacity-60"
                          />
                        )}
                      </div>
                    )}

                    {/* Crisp 190-bar adaptive RF FFT Trace */}
                    <svg
                      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      <defs>
                        <linearGradient
                          id={activeBarGradId}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop offset="0%" stopColor="var(--color-fft-top)" />
                          <stop offset="48%" stopColor="var(--color-fft-mid)" />
                          <stop offset="100%" stopColor="var(--color-fft-bottom)" />
                        </linearGradient>
                      </defs>

                      {fftBars.map((bar, index) => {
                        const barWidth = bar.isSelectedPeak ? 2.5 : 1.5;
                        return (
                          <rect
                            key={index}
                            x={bar.x - barWidth / 2}
                            y={BASE_Y - MAX_BAR_HEIGHT}
                            width={barWidth}
                            height={MAX_BAR_HEIGHT}
                            rx={barWidth / 2}
                            fill={
                              bar.isSelectedPeak
                                ? `url(#${activeBarGradId})`
                                : 'var(--color-fft-idle)'
                            }
                            style={{
                              transformOrigin: `${bar.x}px ${BASE_Y}px`,
                              transform: `scaleY(${bar.scaleY})`,
                              opacity: bar.isSelectedPeak
                                ? Math.min(0.96, bar.opacity)
                                : Math.min(0.28, bar.opacity * 1.35),
                              transition:
                                "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                            }}
                          />
                        );
                      })}

                      <line
                        x1="0"
                        y1={BASE_Y}
                        x2={SVG_W}
                        y2={BASE_Y}
                        stroke="var(--color-fft-baseline)"
                        strokeWidth="1"
                      />
                    </svg>

                    {/* True-scale allocation footprint markers along baseline */}
                    {positionedBands.map((item) => {
                      const isSelected = selectedBandId === item.band.id;
                      const clampedL = Math.max(0, item.rawLeftPct);
                      const clampedR = Math.min(100, item.rawRightPct);
                      const rawW = Math.max(0, clampedR - clampedL);
                      const w = isSelected
                        ? activeSpanWidth
                        : Math.min(100, Math.max(0.6, rawW));
                      const leftPct = isSelected
                        ? activeSpanLeft
                        : rawW >= w
                          ? clampedL
                          : Math.max(
                              0,
                              Math.min(100 - w, item.rawCenterPct - w / 2),
                            );
                      const isMatched =
                        !isFilterActive || matchedBandIds.has(item.band.id);
                      return (
                        <span
                          key={`fp-${item.band.id}`}
                          style={{
                            left: `${leftPct}%`,
                            width: `${w}%`,
                            backgroundColor: isSelected
                              ? 'var(--color-accent)'
                              : item.tintHex,
                            opacity: isSelected ? 1 : isMatched ? 0.72 : 0.25,
                            height: isSelected ? '4px' : '3px',
                            bottom: `calc(${baselineBottomPct}% - ${isSelected ? 2 : 1.5}px)`,
                          }}
                          className="pointer-events-none absolute rounded-full transition-[left,width,opacity,height] duration-200"
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Deck B: CSS-Flow Frosted Glass Band Selector Grid (0px pill overlap guaranteed) */}
              <div
                role="group"
                aria-label="Pita spektrum frekuensi interaktif"
                className="flex flex-wrap gap-2 border-t border-black/[0.06] bg-white/30 px-4 py-3.5 sm:px-5 dark:border-white/[0.08] dark:bg-black/20"
              >
                {visibleScopeBands.map((band) => {
                  const isSelected = selectedBandId === band.id;
                  const isMatched =
                    !isFilterActive || matchedBandIds.has(band.id);
                  const catMeta = SERVICE_CATEGORY_META[band.category];

                  return (
                    <motion.button
                      key={`${scope}-${activeCategory ?? "all"}-${band.id}`}
                      type="button"
                      onMouseDown={(event) => {
                        if (event.button === 0) {
                          event.preventDefault();
                        }
                      }}
                      onClick={() => handleSelectBandChip(band)}
                      whileTap={
                        prefersReducedMotion ? undefined : { scale: 0.975 }
                      }
                      transition={SPRING_MICRO}
                      aria-pressed={isSelected}
                      aria-label={`${band.name}${band.band3gpp ? ` (${band.band3gpp})` : ""}, ${formatFrequency(band.minMHz)} sampai ${formatFrequency(band.maxMHz)}, ${catMeta.label}`}
                      style={{
                        boxShadow: isSelected
                          ? `inset 0 1px 0 rgba(255,255,255,0.92), 0 4px 16px -4px ${hexToRgba(catMeta.hex, 0.48)}, 0 12px 26px -10px ${hexToRgba(catMeta.hex, 0.36)}`
                          : isMatched
                            ? 'inset 0 1px 0 rgba(255,255,255,0.88), 0 2px 8px -3px rgba(13,19,32,0.12)'
                            : 'none',
                      }}
                      className={`flex min-h-[44px] flex-col items-start justify-center rounded-xl px-3 py-1.5 text-left transition-[background-color,box-shadow,opacity] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[40px] ${
                        isSelected
                          ? 'bg-white/92 text-ink backdrop-blur-md dark:bg-[#132b47]/88 dark:text-[#f8fafc]'
                          : isMatched
                            ? 'bg-white/60 text-ink backdrop-blur-md hover:bg-white/84 dark:bg-white/[0.06] dark:text-[#e2e8f0] dark:hover:bg-white/[0.12]'
                            : 'bg-white/25 text-ink-muted opacity-40 hover:opacity-75 dark:bg-white/[0.03] dark:text-[#94a3b8]'
                      }`}
                    >
                      <span className="rf-num text-[11.5px] leading-tight font-semibold whitespace-nowrap">
                        {band.shortLabel}
                      </span>
                      <span className="rf-num mt-0.5 text-[10.5px] leading-tight whitespace-nowrap text-ink-muted dark:text-[#9fb0c6]">
                        {formatFrequency(band.minMHz)} -{" "}
                        {formatFrequency(band.maxMHz)}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}
      </div>

      {/* Clean Integrated Scope Switcher Rail (zero redundant filler copy) */}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-black/[0.055] px-4 py-2.5 sm:px-5 dark:border-white/[0.07]">
        <SegmentedControl
          layoutId="analyzer-scope-pill"
          options={SCOPE_OPTIONS}
          value={scope}
          onChange={handleScopeChange}
          ariaLabel="Mode tampilan spectrum analyzer"
          semantics="group"
          size="sm"
        />
      </div>
    </section>
  );
}

export interface SpectrumBandListProps {
  allBands: readonly SpectrumBand[];
  matchedBandIds: ReadonlySet<string>;
  isFilterActive: boolean;
  selectedBandId: string | null;
  searchQuery?: string;
  onSelectBand: (band: SpectrumBand) => void;
  onSelectSuggestedBand?: (band: SpectrumBand) => void;
  onResetFilters?: () => void;
}

export function SpectrumBandList({
  allBands,
  matchedBandIds,
  isFilterActive,
  selectedBandId,
  searchQuery = "",
  onSelectBand,
  onSelectSuggestedBand,
  onResetFilters,
}: SpectrumBandListProps) {
  const hasNoMatches = isFilterActive && matchedBandIds.size === 0;
  const parsedQueryFreqMHz = hasNoMatches
    ? parseFrequencyInput(searchQuery)
    : null;

  const existsInDatasetIgnoringFacets =
    parsedQueryFreqMHz !== null &&
    allBands.some(
      (band) =>
        (parsedQueryFreqMHz >= band.minMHz &&
          parsedQueryFreqMHz <= band.maxMHz) ||
        (band.uplink !== undefined &&
          parsedQueryFreqMHz >= band.uplink.minMHz &&
          parsedQueryFreqMHz <= band.uplink.maxMHz) ||
        (band.downlink !== undefined &&
          parsedQueryFreqMHz >= band.downlink.minMHz &&
          parsedQueryFreqMHz <= band.downlink.maxMHz),
    );

  const nearestSuggestions =
    parsedQueryFreqMHz !== null
      ? findNearestBands(allBands, parsedQueryFreqMHz, 3)
      : [];

  const visibleBands = useMemo(
    () =>
      allBands.filter((band) => !isFilterActive || matchedBandIds.has(band.id)),
    [allBands, isFilterActive, matchedBandIds],
  );

  if (hasNoMatches) {
    return (
      <div role="status" className="surface-card space-y-4 rounded-2xl p-5">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold text-ink">
              {parsedQueryFreqMHz !== null
                ? existsInDatasetIgnoringFacets
                  ? `Frekuensi ${formatFrequency(parsedQueryFreqMHz)} tersembunyi oleh filter aktif.`
                  : `Frekuensi ${formatFrequency(parsedQueryFreqMHz)} tidak berada di rentang dataset ini.`
                : "Tidak ada pita yang cocok dengan pencarian atau filter saat ini."}
            </p>
            <p className="text-xs leading-relaxed text-ink-muted">
              {parsedQueryFreqMHz !== null
                ? existsInDatasetIgnoringFacets
                  ? "Pita yang mencakup frekuensi tersebut ada di dataset, tetapi tersaring oleh kategori atau skema izin aktif."
                  : `Pilih salah satu pita terdekat berikut atau reset filter untuk menampilkan seluruh ${allBands.length} pita TASFRI 2026.`
                : "Coba kata kunci seperti 703 MHz, 2.4 GHz, n41, LoRa, atau SATRIA."}
            </p>
          </div>

          {onResetFilters && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onResetFilters}
              aria-label="Reset semua filter pencarian"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Filter</span>
            </Button>
          )}
        </div>

        {nearestSuggestions.length > 0 && (
          <div className="border-t border-border pt-3.5">
            <p className="mb-2.5 text-xs font-medium text-ink-muted">
              {existsInDatasetIgnoringFacets
                ? "Pita yang mencakup atau terdekat"
                : "Pita terdekat dalam dataset"}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {nearestSuggestions.map((band) => {
                const catMeta = SERVICE_CATEGORY_META[band.category];
                return (
                  <button
                    key={band.id}
                    type="button"
                    onClick={() =>
                      (onSelectSuggestedBand ?? onSelectBand)(band)
                    }
                    aria-label={`Pilih pita terdekat ${band.name} dan tampilkan detailnya`}
                    className="surface-control flex min-h-[52px] min-w-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left transition-[background-color,box-shadow] hover:bg-white/95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:hover:bg-white/[0.14]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: catMeta.hex }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs font-semibold text-ink">
                          {band.shortLabel}
                        </span>
                      </div>
                      <p className="rf-num mt-0.5 truncate text-xs text-ink-muted">
                        {formatFrequency(band.minMHz)} -{" "}
                        {formatFrequency(band.maxMHz)}
                      </p>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-ink-muted"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="border-t border-b border-border">
      <div className="flex items-center justify-between gap-2 border-b border-border/80 px-1 py-3 sm:px-2">
        <h2 className="text-sm font-semibold tracking-tight text-ink">
          Daftar Pita TASFRI 2026
        </h2>
        <span className="rf-num text-xs text-ink-muted">
          {visibleBands.length} ditampilkan
        </span>
      </div>

      <ul
        aria-label="Daftar lengkap pita spektrum terkurasi"
        className="divide-y divide-border/80"
      >
        {visibleBands.map((band) => {
          const catMeta = SERVICE_CATEGORY_META[band.category];
          const licMeta = LICENSE_TYPE_META[band.licenseType];
          const isSelected = band.id === selectedBandId;
          return (
            <li key={band.id}>
              <button
                type="button"
                onMouseDown={(event) => {
                  if (event.button === 0) {
                    event.preventDefault();
                  }
                }}
                onClick={() => onSelectBand(band)}
                aria-pressed={isSelected}
                style={
                  isSelected
                    ? {
                        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.85), 0 4px 16px -6px ${hexToRgba(catMeta.hex, 0.36)}`,
                      }
                    : undefined
                }
                className={`relative flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-[background-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent sm:px-3 ${
                  isSelected
                    ? 'bg-white/80 dark:bg-white/[0.09]'
                    : 'bg-transparent hover:bg-white/45 dark:hover:bg-white/[0.04]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: catMeta.hex }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="truncate text-sm font-medium text-ink">
                      {band.shortLabel}
                    </span>
                    {band.band3gpp && (
                      <span className="rf-num text-xs text-ink-muted">
                        {band.band3gpp}
                      </span>
                    )}
                    {band.is5gPriorityIndonesia && (
                      <Badge variant="accent" mono>
                        5G
                      </Badge>
                    )}
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-muted sm:hidden">
                    <span className="rf-num">
                      {formatFrequency(band.minMHz)} -{" "}
                      {formatFrequency(band.maxMHz)}
                    </span>{" "}
                    · BW{" "}
                    <span className="rf-num">
                      {formatFrequency(band.bandwidthMHz)}
                    </span>
                  </span>
                </span>

                <span className="rf-num hidden shrink-0 text-right text-xs font-medium text-ink sm:block sm:w-44">
                  {formatFrequency(band.minMHz)} -{" "}
                  {formatFrequency(band.maxMHz)}
                </span>
                <span className="rf-num hidden shrink-0 text-right text-xs text-ink-muted md:block md:w-20">
                  {formatFrequency(band.bandwidthMHz)}
                </span>
                <span className="hidden shrink-0 text-right text-xs text-ink-muted lg:block lg:w-24">
                  {band.duplexMode === "Simplex / Broadcast"
                    ? "Broadcast"
                    : band.duplexMode}
                </span>
                <span className="hidden shrink-0 text-right text-xs text-ink-muted xl:block xl:w-24">
                  {licMeta.shortLabel}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
