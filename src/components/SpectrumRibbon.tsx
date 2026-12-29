import { ArrowRight, RotateCcw } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import {
  LICENSE_TYPE_META,
  SERVICE_CATEGORY_META,
} from '../data/spectrumBands';
import {
  findNearestBands,
  formatFrequency,
  parseFrequencyInput,
} from '../lib/rfMath';
import type { SpectrumBand, SpectrumRegion } from '../types/spectrum';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import {
  SegmentedControl,
  type SegmentedControlOption,
} from './ui/SegmentedControl';

type AnalyzerScope = 'FEATURED' | 'ALL' | SpectrumRegion;

interface ScopeTick {
  freqMHz: number;
  label: string;
}

interface ScopeConfig {
  id: AnalyzerScope;
  label: string;
  minMHz: number;
  maxMHz: number;
  scale: 'log' | 'linear';
  ticks: readonly ScopeTick[];
}

const FEATURED_SLOTS: readonly {
  bandId: string;
  slotPct: number;
  widthPct: number;
  title: string;
  subtitle: string;
  tintHex: string;
}[] = [
  {
    bandId: 'cell-n28-700',
    slotPct: 14,
    widthPct: 10.5,
    title: '700 MHz',
    subtitle: 'n28',
    tintHex: '#f59e0b',
  },
  {
    bandId: 'cell-n3-1800',
    slotPct: 33,
    widthPct: 11.2,
    title: '1800 MHz',
    subtitle: 'n3',
    tintHex: '#7c3aed',
  },
  {
    bandId: 'wifi-2g4',
    slotPct: 45,
    widthPct: 9.8,
    title: '2,4 GHz',
    subtitle: 'Wi-Fi / IoT',
    tintHex: '#10b981',
  },
  {
    bandId: 'cell-n41-2600',
    slotPct: 55.5,
    widthPct: 9.5,
    title: '2,6 GHz',
    subtitle: 'n41',
    tintHex: '#0d9488',
  },
  {
    bandId: 'wifi-5g-5800',
    slotPct: 68.5,
    widthPct: 13.5,
    title: '5,8 GHz',
    subtitle: 'Izin Kelas',
    tintHex: '#0284c7',
  },
  {
    bandId: 'cell-n258-26ghz',
    slotPct: 88,
    widthPct: 10.8,
    title: '26 GHz',
    subtitle: 'mmWave',
    tintHex: '#d946ef',
  },
];

const FEATURED_TICKS: readonly { posPct: number; label: string; bandId?: string }[] =
  [
    { posPct: 2, label: '0 Hz' },
    { posPct: 8, label: '500 MHz' },
    { posPct: 14, label: '700 MHz', bandId: 'cell-n28-700' },
    { posPct: 22, label: '1 GHz' },
    { posPct: 33, label: '1,8 GHz', bandId: 'cell-n3-1800' },
    { posPct: 39.5, label: '2,1 GHz', bandId: 'cell-n1-2100' },
    { posPct: 45, label: '2,4 GHz', bandId: 'wifi-2g4' },
    { posPct: 55.5, label: '2,6 GHz', bandId: 'cell-n41-2600' },
    { posPct: 68.5, label: '5,8 GHz', bandId: 'wifi-5g-5800' },
    { posPct: 79, label: '12 GHz', bandId: 'sat-ku-dl' },
    { posPct: 88, label: '26 GHz', bandId: 'cell-n258-26ghz' },
    { posPct: 97, label: '30 GHz', bandId: 'sat-ka-ul' },
  ];

const SCOPE_CONFIGS: Record<Exclude<AnalyzerScope, 'FEATURED'>, ScopeConfig> = {
  ALL: {
    id: 'ALL',
    label: 'Semua 23',
    minMHz: 70,
    maxMHz: 34000,
    scale: 'log',
    ticks: [
      { freqMHz: 100, label: '100 MHz' },
      { freqMHz: 300, label: '300 MHz' },
      { freqMHz: 700, label: '700' },
      { freqMHz: 1800, label: '1,8 GHz' },
      { freqMHz: 2600, label: '2,6 GHz' },
      { freqMHz: 5800, label: '5,8 GHz' },
      { freqMHz: 12000, label: '12 GHz' },
      { freqMHz: 30000, label: '30 GHz' },
    ],
  },
  VHF: {
    id: 'VHF',
    label: 'VHF',
    minMHz: 80,
    maxMHz: 170,
    scale: 'linear',
    ticks: [
      { freqMHz: 87.5, label: '87,5' },
      { freqMHz: 108, label: '108' },
      { freqMHz: 125, label: '125' },
      { freqMHz: 145, label: '145' },
      { freqMHz: 165, label: '165 MHz' },
    ],
  },
  UHF: {
    id: 'UHF',
    label: 'UHF',
    minMHz: 450,
    maxMHz: 2750,
    scale: 'linear',
    ticks: [
      { freqMHz: 500, label: '500 MHz' },
      { freqMHz: 900, label: '900' },
      { freqMHz: 1500, label: '1,5 GHz' },
      { freqMHz: 2100, label: '2,1 GHz' },
      { freqMHz: 2700, label: '2,7 GHz' },
    ],
  },
  SHF: {
    id: 'SHF',
    label: 'SHF',
    minMHz: 3200,
    maxMHz: 31000,
    scale: 'log',
    ticks: [
      { freqMHz: 3500, label: '3,5 GHz' },
      { freqMHz: 5800, label: '5,8' },
      { freqMHz: 10000, label: '10 GHz' },
      { freqMHz: 18000, label: '18 GHz' },
      { freqMHz: 30000, label: '30 GHz' },
    ],
  },
  mmWave: {
    id: 'mmWave',
    label: 'mmWave',
    minMHz: 24000,
    maxMHz: 30500,
    scale: 'linear',
    ticks: [
      { freqMHz: 24250, label: '24,25' },
      { freqMHz: 26000, label: '26' },
      { freqMHz: 27500, label: '27,5' },
      { freqMHz: 29000, label: '29' },
      { freqMHz: 30000, label: '30 GHz' },
    ],
  },
};

const SCOPE_OPTIONS: readonly SegmentedControlOption<AnalyzerScope>[] = [
  { value: 'FEATURED', label: 'Utama' },
  { value: 'ALL', label: 'Semua' },
  { value: 'VHF', label: 'VHF' },
  { value: 'UHF', label: 'UHF' },
  { value: 'SHF', label: 'SHF' },
  { value: 'mmWave', label: 'mmWave' },
];

const BAR_COUNT = 190;
const SVG_W = 1000;
const SVG_H = 192;
const BASE_Y = 186;
const LANE_COUNT = 4;

function normalizeFrequency(freqMHz: number, config: ScopeConfig): number {
  const clamped = Math.max(config.minMHz, Math.min(config.maxMHz, freqMHz));
  if (config.scale === 'log') {
    const logMin = Math.log10(config.minMHz);
    const logMax = Math.log10(config.maxMHz);
    return ((Math.log10(clamped) - logMin) / (logMax - logMin)) * 100;
  }
  return ((clamped - config.minMHz) / (config.maxMHz - config.minMHz)) * 100;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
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
  leftPct: number;
  widthPct: number;
  centerPct: number;
  lane: number;
  title: string;
  subtitle: string;
  tintHex: string;
  isFeaturedHero: boolean;
}

function packBandsIntoLanes(
  bands: readonly SpectrumBand[],
  config: ScopeConfig,
): PositionedBand[] {
  const projected = bands
    .map((band) => {
      const rawLeft = normalizeFrequency(band.minMHz, config);
      const rawRight = normalizeFrequency(band.maxMHz, config);
      const centerPct = (rawLeft + rawRight) / 2;
      const minPillWidth = config.id === 'ALL' ? 8.0 : 12.5;
      const widthPct = Math.min(100, Math.max(rawRight - rawLeft, minPillWidth));
      const leftPct = Math.max(
        0,
        Math.min(100 - widthPct, centerPct - widthPct / 2),
      );
      const catMeta = SERVICE_CATEGORY_META[band.category];
      return {
        band,
        leftPct,
        widthPct,
        centerPct,
        endPct: leftPct + widthPct,
        tintHex: catMeta.hex,
      };
    })
    .sort((a, b) => a.leftPct - b.leftPct);

  const laneEnds = new Array<number>(LANE_COUNT).fill(-10);
  const result: PositionedBand[] = [];

  for (const item of projected) {
    let chosenLane = laneEnds.findIndex((end) => end + 0.9 <= item.leftPct);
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
      leftPct: item.leftPct,
      widthPct: item.widthPct,
      centerPct: item.centerPct,
      lane: chosenLane,
      title: item.band.shortLabel,
      subtitle: item.band.band3gpp ?? item.band.duplexMode,
      tintHex: item.tintHex,
      isFeaturedHero: false,
    });
  }

  return result;
}

interface FftBar {
  x: number;
  height: number;
  color: string;
  opacity: number;
  isSelectedPeak: boolean;
}

function buildFftBars(
  positioned: readonly PositionedBand[],
  selectedBandId: string | null,
  matchedBandIds: ReadonlySet<string>,
  isFilterActive: boolean,
): FftBar[] {
  const bars: FftBar[] = [];
  const step = SVG_W / BAR_COUNT;

  for (let i = 0; i < BAR_COUNT; i += 1) {
    const tPct = ((i + 0.5) / BAR_COUNT) * 100;
    const x = (i + 0.5) * step;
    const jitter = pseudoNoise(i);

    let bestContrib = 0;
    let barColor = 'var(--color-ink-muted)';
    let isSelectedPeak = false;
    let energy = 0.045 + jitter * 0.065;

    for (const item of positioned) {
      const isMatched = !isFilterActive || matchedBandIds.has(item.band.id);
      const isSelected = item.band.id === selectedBandId;
      if (!isMatched && !isSelected) {
        continue;
      }

      const sigma = Math.max(1.3, item.widthPct * 0.28);
      const dist = tPct - item.centerPct;
      const bell = Math.exp(-(dist * dist) / (2 * sigma * sigma));
      const amp = isSelected ? 0.58 : 0.27;
      const contrib = bell * (amp * (0.72 + jitter * 0.45));

      energy += contrib;

      if (contrib > bestContrib && bell > 0.14) {
        bestContrib = contrib;
        barColor = isSelected ? 'var(--color-accent)' : item.tintHex;
        isSelectedPeak = isSelected;
      }
    }

    const height = Math.max(4, Math.min(BASE_Y - 34, energy * (BASE_Y - 26)));
    const opacity = isSelectedPeak
      ? 0.55
      : bestContrib > 0.02
        ? 0.36
        : 0.14;

    bars.push({ x, height, color: barColor, opacity, isSelectedPeak });
  }

  return bars;
}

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
  const [scope, setScope] = useState<AnalyzerScope>('FEATURED');

  const selectedBand =
    allBands.find((band) => band.id === selectedBandId) ?? allBands[0];
  const isSelectedInFeatured = FEATURED_SLOTS.some(
    (slot) => slot.bandId === selectedBand?.id,
  );

  // If the user selects a non-featured band while in FEATURED mode, jump display to its region cleanly.
  const effectiveScope: AnalyzerScope =
    scope === 'FEATURED' && !isSelectedInFeatured && selectedBand
      ? selectedBand.region
      : scope;

  const isFeaturedMode = effectiveScope === 'FEATURED';

  const positionedBands = useMemo<PositionedBand[]>(() => {
    if (isFeaturedMode) {
      return FEATURED_SLOTS.map((slot) => {
        const band = allBands.find((item) => item.id === slot.bandId);
        if (!band) {
          return null;
        }
        return {
          band,
          leftPct: slot.slotPct - slot.widthPct / 2,
          widthPct: slot.widthPct,
          centerPct: slot.slotPct,
          lane: 0,
          title: slot.title,
          subtitle: slot.subtitle,
          tintHex: slot.tintHex,
          isFeaturedHero: true,
        };
      }).filter((item): item is PositionedBand => item !== null);
    }

    const config = SCOPE_CONFIGS[effectiveScope];
    const scoped =
      effectiveScope === 'ALL'
        ? allBands
        : allBands.filter((band) => band.region === effectiveScope);
    return packBandsIntoLanes(scoped, config);
  }, [allBands, effectiveScope, isFeaturedMode]);

  const activePositioned = useMemo(
    () =>
      positionedBands.find((item) => item.band.id === selectedBandId) ?? null,
    [positionedBands, selectedBandId],
  );

  const fftBars = useMemo(
    () =>
      buildFftBars(
        positionedBands,
        selectedBandId,
        matchedBandIds,
        isFilterActive,
      ),
    [positionedBands, selectedBandId, matchedBandIds, isFilterActive],
  );

  const rulerTicks = useMemo(() => {
    if (isFeaturedMode) {
      return FEATURED_TICKS.map((tick) => ({
        posPct: tick.posPct,
        label: tick.label,
        isActive: tick.bandId === selectedBandId,
      }));
    }
    const config = SCOPE_CONFIGS[effectiveScope];
    return config.ticks.map((tick) => ({
      posPct: normalizeFrequency(tick.freqMHz, config),
      label: tick.label,
      isActive:
        activePositioned !== null &&
        Math.abs(normalizeFrequency(tick.freqMHz, config) - activePositioned.centerPct) <
          6,
    }));
  }, [activePositioned, effectiveScope, isFeaturedMode, selectedBandId]);

  const stageHeightClass = isFeaturedMode ? 'h-[196px]' : 'h-[222px]';
  const showAllBandsInScopeToggle = effectiveScope !== 'FEATURED';

  return (
    <section
      aria-labelledby="spectrum-analyzer-heading"
      className="surface-card overflow-hidden rounded-2xl"
    >
      <h2 id="spectrum-analyzer-heading" className="sr-only">
        Hero Interactive Spectrum Analyzer
      </h2>

      <div className="overflow-x-auto">
        <div className="relative min-w-[760px] px-4 pt-3.5 pb-0 sm:px-5">
          {/* Top Frequency Ruler (matches mockup anatomy) */}
          <div aria-hidden="true" className="relative select-none">
            <div className="relative h-4 w-full">
              {rulerTicks.map((tick) => {
                const translateClass =
                  tick.posPct < 4
                    ? 'translate-x-0'
                    : tick.posPct > 96
                      ? '-translate-x-full'
                      : '-translate-x-1/2';
                return (
                  <span
                    key={tick.label}
                    style={{ left: `${tick.posPct}%` }}
                    className={`rf-num absolute top-0 text-[11px] leading-none whitespace-nowrap transition-colors ${translateClass} ${
                      tick.isActive
                        ? 'font-semibold text-accent'
                        : 'text-ink-muted'
                    }`}
                  >
                    {tick.label}
                  </span>
                );
              })}
            </div>

            <div className="relative mt-1 h-2.5 w-full border-t border-border">
              {Array.from({ length: 97 }, (_, index) => {
                const isMajor = index % 8 === 0;
                const leftPct = (index / 96) * 100;
                return (
                  <span
                    key={index}
                    style={{ left: `${leftPct}%` }}
                    className={`absolute top-0 w-px -translate-x-1/2 ${
                      isMajor
                        ? 'h-2.5 bg-border-control/70'
                        : 'h-1.5 bg-border-strong'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Interactive Stage: vertical highlight column + FFT comb spikes + pastel glass pills */}
          <div
            className={`relative w-full select-none ${stageHeightClass}`}
            role="group"
            aria-label="Pita spektrum frekuensi interaktif"
          >
            {/* Active Vertical Highlight Wash */}
            {activePositioned && (
              <motion.div
                layout
                transition={{ type: 'spring', stiffness: 400, damping: 36 }}
                aria-hidden="true"
                style={{
                  left: `${activePositioned.leftPct - 1.2}%`,
                  width: `${activePositioned.widthPct + 2.4}%`,
                }}
                className="pointer-events-none absolute inset-y-0 bg-gradient-to-b from-accent/[0.06] via-accent/[0.11] to-accent/[0.04]"
              >
                <span className="absolute top-0 bottom-0 left-1/2 w-[1px] -translate-x-1/2 bg-accent/40" />
              </motion.div>
            )}

            {/* Multi-Color Fine Vertical RF FFT Spectrum Waveform */}
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {fftBars.map((bar, index) => (
                <line
                  key={index}
                  x1={bar.x}
                  y1={BASE_Y}
                  x2={bar.x}
                  y2={BASE_Y - bar.height}
                  stroke={bar.color}
                  strokeWidth={bar.isSelectedPeak ? 2.1 : 1.5}
                  strokeLinecap="round"
                  opacity={bar.opacity}
                />
              ))}
              <line
                x1="0"
                y1={BASE_Y}
                x2={SVG_W}
                y2={BASE_Y}
                stroke="var(--color-border)"
                strokeWidth="1"
              />
            </svg>

            {/* Translucent Pastel Glass Pills */}
            {positionedBands.map((item) => {
              const {
                band,
                leftPct,
                widthPct,
                lane,
                title,
                subtitle,
                tintHex,
                isFeaturedHero,
              } = item;
              const isSelected = selectedBandId === band.id;
              const isMatched = !isFilterActive || matchedBandIds.has(band.id);
              const catMeta = SERVICE_CATEGORY_META[band.category];
              const accentHex = isSelected ? '#0a84ff' : tintHex;

              const topPx = isFeaturedHero ? 30 : 12 + lane * 40;
              const heightClass = isFeaturedHero ? 'h-[62px]' : 'h-[32px]';

              const pillStyle = isSelected
                ? {
                    left: `${leftPct}%`,
                    width: `${widthPct}%`,
                    top: `${topPx}px`,
                    background: `linear-gradient(180deg, ${hexToRgba(accentHex, 0.13)}, ${hexToRgba(accentHex, 0.24)})`,
                    borderColor: hexToRgba(accentHex, 0.9),
                    boxShadow: `0 0 0 1px ${hexToRgba(accentHex, 0.28)}, 0 10px 28px -8px ${hexToRgba(accentHex, 0.55)}`,
                    backdropFilter: 'blur(12px)',
                    WebkitBackdropFilter: 'blur(12px)',
                  }
                : {
                    left: `${leftPct}%`,
                    width: `${widthPct}%`,
                    top: `${topPx}px`,
                    background: isMatched
                      ? `linear-gradient(180deg, ${hexToRgba(tintHex, 0.14)}, ${hexToRgba(tintHex, 0.24)})`
                      : 'transparent',
                    borderColor: isMatched
                      ? hexToRgba(tintHex, 0.45)
                      : 'var(--color-border-strong)',
                    backdropFilter: isMatched ? 'blur(8px)' : undefined,
                    WebkitBackdropFilter: isMatched ? 'blur(8px)' : undefined,
                  };

              return (
                <button
                  key={band.id}
                  type="button"
                  onClick={() => onSelectBand(band)}
                  aria-pressed={isSelected}
                  aria-label={`${band.name}${band.band3gpp ? ` (${band.band3gpp})` : ''}, ${formatFrequency(band.minMHz)} sampai ${formatFrequency(band.maxMHz)}, ${catMeta.label}`}
                  style={pillStyle}
                  className={`absolute flex flex-col items-center justify-center overflow-hidden border px-2 text-center transition-[transform,opacity,box-shadow,border-color] duration-150 focus-visible:z-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${heightClass} ${
                    isFeaturedHero ? 'rounded-2xl' : 'rounded-xl'
                  } ${
                    isSelected
                      ? 'z-20 scale-[1.03] text-ink'
                      : isMatched
                        ? 'z-10 text-ink hover:z-20 hover:scale-[1.02]'
                        : 'z-0 border-dashed text-ink-muted opacity-35 hover:z-20 hover:opacity-90'
                  }`}
                >
                  <span
                    className={`rf-num truncate leading-tight font-semibold ${
                      isFeaturedHero ? 'text-[13px] sm:text-sm' : 'text-[11px]'
                    }`}
                  >
                    {title}
                  </span>
                  {isFeaturedHero && (
                    <span className="mt-0.5 truncate text-[11px] leading-tight text-ink-muted">
                      {isSelected ? `${subtitle} · Terpilih` : subtitle}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subtle Bottom Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2 sm:px-5">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span className="md:hidden">Geser horizontal untuk skala penuh</span>
          <span className="hidden md:inline">
            {isFeaturedMode
              ? 'Tampilan ringkas 6 pita utama TASFRI 2026'
              : `Mode ${showAllBandsInScopeToggle ? SCOPE_CONFIGS[effectiveScope].label : 'Utama'} (${positionedBands.length} pita)`}
          </span>
        </div>

        <SegmentedControl
          layoutId="analyzer-scope-pill"
          options={SCOPE_OPTIONS}
          value={effectiveScope}
          onChange={setScope}
          ariaLabel="Mode tampilan spectrum analyzer"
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
  searchQuery = '',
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
                : 'Tidak ada pita yang cocok dengan pencarian atau filter saat ini.'}
            </p>
            <p className="text-xs leading-relaxed text-ink-muted">
              {parsedQueryFreqMHz !== null
                ? existsInDatasetIgnoringFacets
                  ? 'Pita yang mencakup frekuensi tersebut ada di dataset, tetapi tersaring oleh kategori atau skema izin aktif.'
                  : `Pilih salah satu pita terdekat berikut atau reset filter untuk menampilkan seluruh ${allBands.length} pita TASFRI 2026.`
                : 'Coba kata kunci seperti 703 MHz, 2.4 GHz, n41, LoRa, atau SATRIA.'}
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
                ? 'Pita yang mencakup atau terdekat'
                : 'Pita terdekat dalam dataset'}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {nearestSuggestions.map((band) => {
                const catMeta = SERVICE_CATEGORY_META[band.category];
                return (
                  <button
                    key={band.id}
                    type="button"
                    onClick={() => (onSelectSuggestedBand ?? onSelectBand)(band)}
                    aria-label={`Pilih pita terdekat ${band.name} dan tampilkan detailnya`}
                    className="flex min-h-[52px] min-w-0 items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 text-left transition-colors hover:border-border-control hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
                        {formatFrequency(band.minMHz)} -{' '}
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
    <div className="surface-card overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
        <h2 className="text-sm font-semibold text-ink">
          Daftar Pita TASFRI 2026
        </h2>
        <span className="rf-num text-xs text-ink-muted">
          {visibleBands.length} ditampilkan
        </span>
      </div>

      <ul
        aria-label="Daftar lengkap pita spektrum terkurasi"
        className="divide-y divide-border"
      >
        {visibleBands.map((band) => {
          const catMeta = SERVICE_CATEGORY_META[band.category];
          const licMeta = LICENSE_TYPE_META[band.licenseType];
          const isSelected = band.id === selectedBandId;
          return (
            <li key={band.id}>
              <button
                type="button"
                onClick={() => onSelectBand(band)}
                aria-pressed={isSelected}
                className={`relative flex min-h-[50px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent sm:px-5 ${
                  isSelected
                    ? 'bg-accent-soft/65 dark:bg-accent-soft/80'
                    : 'bg-transparent hover:bg-surface-subtle'
                }`}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: catMeta.hex }}
                    className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full"
                  />
                )}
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
                      {formatFrequency(band.minMHz)} -{' '}
                      {formatFrequency(band.maxMHz)}
                    </span>{' '}
                    · BW{' '}
                    <span className="rf-num">
                      {formatFrequency(band.bandwidthMHz)}
                    </span>
                  </span>
                </span>

                <span className="rf-num hidden shrink-0 text-right text-xs font-medium text-ink sm:block sm:w-44">
                  {formatFrequency(band.minMHz)} - {formatFrequency(band.maxMHz)}
                </span>
                <span className="rf-num hidden shrink-0 text-right text-xs text-ink-muted md:block md:w-20">
                  {formatFrequency(band.bandwidthMHz)}
                </span>
                <span className="hidden shrink-0 text-right text-xs text-ink-muted lg:block lg:w-24">
                  {band.duplexMode === 'Simplex / Broadcast'
                    ? 'Broadcast'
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
