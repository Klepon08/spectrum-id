import { RotateCcw, Search, X } from 'lucide-react';
import {
  LICENSE_TYPE_META,
  SERVICE_CATEGORY_META,
} from '../data/spectrumBands';
import { formatFrequency, parseFrequencyInput } from '../lib/rfMath';
import type { LicenseType, ServiceCategory } from '../types/spectrum';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';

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

const CATEGORY_ORDER: readonly ServiceCategory[] = [
  'cellular',
  'class-license',
  'broadcast',
  'satellite',
  'aviation-maritime',
];

const CATEGORY_LABEL: Record<ServiceCategory, string> = {
  cellular: 'Seluler',
  'class-license': 'Izin Kelas / IoT',
  broadcast: 'Penyiaran',
  satellite: 'Satelit',
  'aviation-maritime': 'Aviasi / Maritim',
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
      className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-2.5"
    >
      <h2 id="search-filter-heading" className="sr-only">
        Pencarian dan filter pita frekuensi
      </h2>

      <div className="relative min-w-0 flex-1">
        <label htmlFor="spectrum-search-input" className="sr-only">
          Cari angka frekuensi dalam MHz atau GHz, kode band 3GPP, atau nama
          layanan
        </label>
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
          placeholder="Cari frekuensi atau pita: 703 MHz, 2.4 GHz, n41, LoRa, SATRIA"
          autoComplete="off"
          spellCheck={false}
          className="surface-card min-h-[44px] w-full rounded-xl py-2 pr-12 pl-10 text-base text-ink placeholder:text-ink-muted transition-colors focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[38px] sm:pr-11 sm:text-sm"
        />
        {query.length > 0 && (
          <button
            type="button"
            onClick={() => onQueryChange('')}
            aria-label="Hapus kata kunci pencarian"
            className="absolute top-1/2 right-0 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-black/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent sm:right-0.5 sm:h-9 sm:w-9 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 lg:flex lg:shrink-0 lg:items-center">
        <div className="min-w-0">
          <label htmlFor="spectrum-category-select" className="sr-only">
            Filter kategori dinas radio
          </label>
          <select
            id="spectrum-category-select"
            value={categoryFilter}
            onChange={(event) =>
              onCategoryChange(event.target.value as ServiceCategory | 'all')
            }
            className="surface-card min-h-[44px] w-full min-w-0 rounded-xl px-3 py-1.5 text-base font-medium text-ink transition-colors focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[38px] sm:text-xs lg:w-auto"
          >
            <option value="all">Semua Kategori</option>
            {CATEGORY_ORDER.map((categoryId) => (
              <option key={categoryId} value={categoryId}>
                {CATEGORY_LABEL[categoryId] ??
                  SERVICE_CATEGORY_META[categoryId].shortLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label htmlFor="spectrum-license-select" className="sr-only">
            Filter skema perizinan
          </label>
          <select
            id="spectrum-license-select"
            value={licenseFilter}
            onChange={(event) =>
              onLicenseChange(event.target.value as LicenseType | 'all')
            }
            className="surface-card min-h-[44px] w-full min-w-0 rounded-xl px-3 py-1.5 text-base font-medium text-ink transition-colors focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[38px] sm:text-xs lg:w-auto"
          >
            <option value="all">Semua Izin</option>
            {LICENSE_ORDER.map((licenseId) => (
              <option key={licenseId} value={licenseId}>
                {LICENSE_TYPE_META[licenseId].shortLabel}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 lg:justify-end">
        {detectedFreqMHz !== null && (
          <Badge variant="accent" mono>
            {formatFrequency(detectedFreqMHz)}
          </Badge>
        )}

        <p
          aria-live="polite"
          className="rf-num text-xs font-medium whitespace-nowrap text-ink-muted"
        >
          <span className="font-semibold text-ink">{matchedCount}</span>/
          <span>{totalCount}</span> pita
        </p>

        {hasActiveFilter && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            aria-label="Reset semua pencarian dan filter"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </Button>
        )}
      </div>
    </section>
  );
}
