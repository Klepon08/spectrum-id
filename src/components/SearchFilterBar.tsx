import { RotateCcw, Search, X } from 'lucide-react';
import {
  LICENSE_TYPE_META,
  SERVICE_CATEGORY_META,
} from '../data/spectrumBands';
import { formatFrequency, parseFrequencyInput } from '../lib/rfMath';
import type { LicenseType, ServiceCategory } from '../types/spectrum';

export interface SearchFilterBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  categoryFilter: ServiceCategory | 'all';
  onCategoryChange: (category: ServiceCategory | 'all') => void;
  licenseFilter: LicenseType | 'all';
  onLicenseChange: (license: LicenseType | 'all') => void;
  matchedCount: number;
  totalCount: number;
  onReset: () => void;
}

const QUICK_SEARCH_CHIPS = [
  '703 MHz',
  '2.4 GHz',
  'n41',
  'LoRa',
  'SATRIA',
] as const;

const CATEGORY_ORDER: readonly ServiceCategory[] = [
  'cellular',
  'class-license',
  'broadcast',
  'satellite',
  'aviation-maritime',
];

/**
 * Concise pill labels that distinguish the service category from the
 * licensing scheme filter (e.g., "Izin Kelas / IoT" vs "Izin Kelas").
 */
const CATEGORY_PILL_LABEL: Record<ServiceCategory, string> = {
  cellular: 'Seluler',
  'class-license': 'Izin Kelas / IoT',
  broadcast: 'Penyiaran',
  satellite: 'Satelit',
  'aviation-maritime': 'Penerbangan / Maritim',
};

const LICENSE_ORDER: readonly LicenseType[] = ['izin-pita', 'isr', 'izin-kelas'];

export function SearchFilterBar({
  query,
  onQueryChange,
  categoryFilter,
  onCategoryChange,
  licenseFilter,
  onLicenseChange,
  matchedCount,
  totalCount,
  onReset,
}: SearchFilterBarProps) {
  const detectedFreqMHz = parseFrequencyInput(query);
  const hasActiveFilter =
    query.trim().length > 0 ||
    categoryFilter !== 'all' ||
    licenseFilter !== 'all';

  return (
    <section
      aria-labelledby="search-filter-heading"
      className="rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      {/* Header row: title, live count, and reset action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          <h2
            id="search-filter-heading"
            className="text-sm font-semibold text-ink"
          >
            Cek Frekuensi
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <p
            aria-live="polite"
            className="text-xs text-ink-muted"
          >
            Menampilkan{' '}
            <span className="rf-num font-semibold text-ink">{matchedCount}</span>{' '}
            dari{' '}
            <span className="rf-num font-medium text-ink">{totalCount}</span>{' '}
            pita
          </p>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onReset}
              aria-label="Reset semua pencarian dan filter"
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-canvas px-2 py-1 text-xs font-medium text-ink transition-colors hover:bg-border/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular"
            >
              <RotateCcw className="h-3 w-3 text-ink-muted" aria-hidden="true" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      </div>

      {/* Search input */}
      <div className="mt-3">
        <label htmlFor="spectrum-search-input" className="sr-only">
          Cari angka frekuensi dalam MHz/GHz atau nama pita
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="spectrum-search-input"
            type="text"
            inputMode="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Cari frekuensi atau pita: 703 MHz, 2.4 GHz, n41, SATRIA..."
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border border-border bg-canvas/70 py-2.5 pr-10 pl-10 text-sm text-ink placeholder:text-ink-muted/70 transition-colors focus:border-cat-cellular focus:bg-surface focus:outline-none focus:ring-2 focus:ring-cat-cellular/20"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Hapus kata kunci pencarian"
              className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-border/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cat-cellular"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Detected frequency badge & quick-search chips */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-muted">Contoh:</span>
          {QUICK_SEARCH_CHIPS.map((chip) => {
            const isActiveChip =
              query.trim().toLowerCase() === chip.toLowerCase();
            return (
              <button
                key={chip}
                type="button"
                onClick={() => onQueryChange(chip)}
                aria-label={`Cari contoh ${chip}`}
                aria-pressed={isActiveChip}
                className={`rf-num cursor-pointer rounded-md border px-2 py-0.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular ${
                  isActiveChip
                    ? 'border-ink bg-ink font-medium text-surface'
                    : 'border-border bg-canvas text-ink hover:border-ink-muted/40 hover:bg-surface'
                }`}
              >
                {chip}
              </button>
            );
          })}

          {detectedFreqMHz !== null && (
            <span className="inline-flex items-center gap-1 rounded-md border border-cat-cellular-border bg-cat-cellular-soft px-2 py-0.5 text-xs text-cat-cellular sm:ml-auto">
              <span>Terdeteksi:</span>
              <span className="rf-num font-semibold">
                {formatFrequency(detectedFreqMHz)}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Facet filters: Service Category & License Type */}
      <div className="mt-4 flex flex-col gap-3 border-t border-border pt-3.5 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
        {/* Service Category pills */}
        <div className="min-w-0">
          <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            Kategori Layanan
          </p>
          <div
            role="group"
            aria-label="Filter kategori layanan"
            className="flex flex-wrap gap-1.5"
          >
            <button
              type="button"
              onClick={() => onCategoryChange('all')}
              aria-label="Tampilkan semua kategori layanan"
              aria-pressed={categoryFilter === 'all'}
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular ${
                categoryFilter === 'all'
                  ? 'border-ink bg-ink text-surface'
                  : 'border-border bg-surface text-ink-muted hover:bg-canvas hover:text-ink'
              }`}
            >
              Semua
            </button>

            {CATEGORY_ORDER.map((categoryId) => {
              const meta = SERVICE_CATEGORY_META[categoryId];
              const isActive = categoryFilter === categoryId;
              return (
                <button
                  key={categoryId}
                  type="button"
                  onClick={() => onCategoryChange(categoryId)}
                  aria-label={`Filter kategori ${meta.label}`}
                  aria-pressed={isActive}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular ${
                    isActive
                      ? `${meta.badgeClass} ring-1 ring-current/30 font-semibold`
                      : 'border border-border bg-surface text-ink-muted hover:bg-canvas hover:text-ink'
                  }`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: meta.hex }}
                    aria-hidden="true"
                  />
                  <span>{CATEGORY_PILL_LABEL[categoryId]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* License Scheme pills */}
        <div className="min-w-0 lg:shrink-0">
          <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            Skema Izin
          </p>
          <div
            role="group"
            aria-label="Filter skema izin"
            className="flex flex-wrap gap-1.5"
          >
            <button
              type="button"
              onClick={() => onLicenseChange('all')}
              aria-label="Tampilkan semua skema izin"
              aria-pressed={licenseFilter === 'all'}
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular ${
                licenseFilter === 'all'
                  ? 'border-ink bg-ink text-surface'
                  : 'border-border bg-surface text-ink-muted hover:bg-canvas hover:text-ink'
              }`}
            >
              Semua
            </button>

            {LICENSE_ORDER.map((licenseId) => {
              const meta = LICENSE_TYPE_META[licenseId];
              const isActive = licenseFilter === licenseId;
              return (
                <button
                  key={licenseId}
                  type="button"
                  onClick={() => onLicenseChange(licenseId)}
                  aria-label={`Filter skema izin ${meta.label}`}
                  aria-pressed={isActive}
                  title={meta.description}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular ${
                    isActive
                      ? 'border-ink bg-ink text-surface'
                      : 'border-border bg-surface text-ink-muted hover:bg-canvas hover:text-ink'
                  }`}
                >
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
