import { ArrowRight, Layers, RotateCcw, SearchX } from 'lucide-react';
import { SERVICE_CATEGORY_META } from '../data/spectrumBands';
import {
  findNearestBands,
  formatFrequency,
  parseFrequencyInput,
} from '../lib/rfMath';
import type {
  ServiceCategory,
  SpectrumBand,
  SpectrumRegion,
} from '../types/spectrum';

export interface SpectrumRibbonProps {
  allBands: readonly SpectrumBand[];
  matchedBandIds: ReadonlySet<string>;
  isFilterActive: boolean;
  selectedBandId: string | null;
  searchQuery?: string;
  onSelectBand: (band: SpectrumBand) => void;
  onSelectSuggestedBand?: (band: SpectrumBand) => void;
  onResetFilters?: () => void;
}

interface RegionConfig {
  id: SpectrumRegion;
  label: string;
  rangeLabel: string;
}

const REGION_CONFIGS: readonly RegionConfig[] = [
  { id: 'VHF', label: 'VHF', rangeLabel: '30 – 300 MHz' },
  { id: 'UHF', label: 'UHF', rangeLabel: '300 – 3.000 MHz' },
  { id: 'SHF', label: 'SHF / Sub-6 GHz+', rangeLabel: '3 – 30 GHz' },
  { id: 'mmWave', label: 'mmWave', rangeLabel: '30 GHz+ · FR2 (≥ 24,25 GHz)' },
];

const LEGEND_ORDER: readonly ServiceCategory[] = [
  'cellular',
  'class-license',
  'broadcast',
  'satellite',
  'aviation-maritime',
];

const LEGEND_LABEL: Record<ServiceCategory, string> = {
  cellular: 'Seluler (4G/5G)',
  'class-license': 'Izin Kelas / IoT',
  broadcast: 'Penyiaran',
  satellite: 'Satelit',
  'aviation-maritime': 'Penerbangan / Maritim',
};

export function SpectrumRibbon({
  allBands,
  matchedBandIds,
  isFilterActive,
  selectedBandId,
  searchQuery = '',
  onSelectBand,
  onSelectSuggestedBand,
  onResetFilters,
}: SpectrumRibbonProps) {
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

  return (
    <section
      aria-labelledby="spectrum-ribbon-heading"
      className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          <h2
            id="spectrum-ribbon-heading"
            className="text-sm font-semibold text-ink"
          >
            Peta Spektrum Interaktif
          </h2>
        </div>
        <span className="rf-num text-[11px] text-ink-muted">
          Klik blok untuk inspeksi
        </span>
      </div>

      {/* Category Legend */}
      <div
        aria-label="Legenda kategori dinas radio"
        className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border pb-3"
      >
        {LEGEND_ORDER.map((categoryId) => {
          const meta = SERVICE_CATEGORY_META[categoryId];
          return (
            <div
              key={categoryId}
              className="flex items-center gap-1.5 text-xs text-ink-muted"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: meta.hex }}
                aria-hidden="true"
              />
              <span>{LEGEND_LABEL[categoryId]}</span>
            </div>
          );
        })}

        <div className="flex items-center gap-1.5 text-xs text-ink-muted">
          <span className="rf-num inline-flex items-center rounded bg-ink px-1 py-0.5 text-[10px] leading-none font-semibold text-surface">
            5G
          </span>
          <span>Prioritas 5G ID</span>
        </div>
      </div>

      {/* Empty filter notice with nearest-band suggestions (keeps dimmed ribbon visible for context) */}
      {hasNoMatches && (
        <div
          role="status"
          className="mt-4 space-y-3 rounded-lg border border-dashed border-border bg-canvas px-4 py-3.5"
        >
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-start gap-2.5">
              <SearchX
                className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink sm:text-sm">
                  {parsedQueryFreqMHz !== null
                    ? existsInDatasetIgnoringFacets
                      ? `Frekuensi ${formatFrequency(parsedQueryFreqMHz)} tersembunyi oleh filter aktif.`
                      : `Frekuensi ${formatFrequency(parsedQueryFreqMHz)} tidak berada di rentang dataset ini.`
                    : 'Tidak ada pita yang cocok dengan pencarian atau filter saat ini.'}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                  {parsedQueryFreqMHz !== null
                    ? existsInDatasetIgnoringFacets
                      ? 'Ada pita yang mencakup frekuensi tersebut, namun tersaring oleh filter kategori/izin. Reset filter untuk melihatnya.'
                      : 'Pilih salah satu pita terdekat di bawah ini atau reset semua filter untuk menjelajahi 23 pita utama TASFRI 2026.'
                    : 'Coba kata kunci seperti 703 MHz, 2.4 GHz, n41, LoRa, atau SATRIA, atau reset semua filter.'}
                </p>
              </div>
            </div>

            {onResetFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                aria-label="Reset semua filter pencarian"
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular"
              >
                <RotateCcw
                  className="h-3.5 w-3.5 text-ink-muted"
                  aria-hidden="true"
                />
                <span>Reset Semua Filter</span>
              </button>
            )}
          </div>

          {nearestSuggestions.length > 0 && (
            <div className="border-t border-border pt-3">
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                {existsInDatasetIgnoringFacets
                  ? 'Pita yang mencakup / terdekat:'
                  : 'Pita terdekat dalam dataset:'}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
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
                      className="flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-left transition-colors hover:border-ink-muted/40 hover:bg-canvas/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: catMeta.hex }}
                            aria-hidden="true"
                          />
                          <span className="truncate text-xs font-semibold text-ink">
                            {band.shortLabel}
                          </span>
                        </div>
                        <p className="rf-num mt-0.5 truncate text-[11px] text-ink-muted">
                          {formatFrequency(band.minMHz)} –{' '}
                          {formatFrequency(band.maxMHz)}
                        </p>
                      </div>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Spectrum Region Groups */}
      <div className="mt-4 space-y-4">
        {REGION_CONFIGS.map((region) => {
          const regionBands = allBands.filter(
            (band) => band.region === region.id,
          );
          if (regionBands.length === 0) {
            return null;
          }

          const matchedInRegion = regionBands.filter((band) =>
            matchedBandIds.has(band.id),
          ).length;

          const gridColsClass =
            regionBands.length === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3';

          return (
            <div key={region.id} className="min-w-0">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h3 className="text-xs font-semibold tracking-wide text-ink">
                    {region.label}
                  </h3>
                  <span className="rf-num text-[11px] text-ink-muted">
                    {region.rangeLabel}
                  </span>
                </div>

                <span className="rf-num text-[11px] text-ink-muted">
                  {isFilterActive
                    ? `${matchedInRegion}/${regionBands.length} cocok`
                    : `${regionBands.length} pita`}
                </span>
              </div>

              <div className="rounded-lg border border-border bg-canvas/70 p-2">
                <div className={`grid gap-2 ${gridColsClass}`}>
                  {regionBands.map((band) => {
                    const catMeta = SERVICE_CATEGORY_META[band.category];
                    const isSelected = selectedBandId === band.id;
                    const isMatched =
                      !isFilterActive || matchedBandIds.has(band.id);

                    const visibilityClass = isMatched
                      ? 'opacity-100'
                      : isSelected
                        ? 'opacity-70 hover:opacity-95 focus-visible:opacity-100'
                        : 'opacity-45 hover:opacity-80 focus-visible:opacity-100';

                    const activeClass = isSelected
                      ? 'ring-2 ring-ink ring-offset-1 ring-offset-canvas border-ink shadow-sm'
                      : '';

                    const rangeText = `${formatFrequency(band.minMHz)} – ${formatFrequency(band.maxMHz)}`;
                    const bwText = `BW ${formatFrequency(band.bandwidthMHz)}`;

                    return (
                      <button
                        key={band.id}
                        type="button"
                        onClick={() => onSelectBand(band)}
                        aria-pressed={isSelected}
                        aria-label={`${band.name}${band.band3gpp ? ` (${band.band3gpp})` : ''}, ${rangeText}, ${catMeta.label}${band.is5gPriorityIndonesia ? ', pita prioritas 5G Indonesia' : ''}`}
                        className={`group relative flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-lg border px-3 pt-3 pb-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular ${catMeta.blockClass} ${visibilityClass} ${activeClass}`}
                      >
                        {/* Top category accent bar */}
                        <span
                          className="absolute inset-x-0 top-0 h-1"
                          style={{ backgroundColor: catMeta.hex }}
                          aria-hidden="true"
                        />

                        {/* Title row + 5G priority badge */}
                        <div className="flex w-full items-start justify-between gap-2">
                          <span className="text-xs leading-snug font-semibold text-ink">
                            {band.shortLabel}
                          </span>
                          {band.is5gPriorityIndonesia && (
                            <span
                              title="Termasuk 5 pita prioritas 5G Indonesia 2026"
                              className="rf-num shrink-0 rounded bg-ink px-1 py-0.5 text-[10px] leading-none font-semibold text-surface"
                            >
                              5G
                            </span>
                          )}
                        </div>

                        {/* Optional 3GPP band identifier or duplex mode */}
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {band.band3gpp ? (
                            <span className="rf-num rounded border border-border bg-surface/90 px-1.5 py-0.5 text-[11px] font-medium text-ink-muted">
                              {band.band3gpp}
                            </span>
                          ) : (
                            <span className="rf-num text-[11px] font-medium text-ink-muted">
                              {band.duplexMode === 'Simplex / Broadcast'
                                ? 'Broadcast / Simplex'
                                : band.duplexMode}
                            </span>
                          )}
                        </div>

                        {/* Frequency range & usable bandwidth */}
                        <div className="mt-auto flex w-full flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 pt-2.5">
                          <span className="rf-num text-[11px] font-medium text-ink">
                            {rangeText}
                          </span>
                          <span className="rf-num text-[11px] text-ink-muted">
                            {bwText}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
