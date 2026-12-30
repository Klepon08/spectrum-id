import { RotateCcw, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  DeviceCategory,
  DeviceRecord,
  SpectrumBand,
} from '../types/spectrum';
import { Badge, VerificationBadge } from './ui/Badge';
import { Button } from './ui/Button';

export interface DeviceExplorerProps {
  devices: readonly DeviceRecord[];
  bands: readonly SpectrumBand[];
  selectedBand: SpectrumBand;
  onSelectBand: (band: SpectrumBand) => void;
}

const CATEGORY_ORDER: readonly DeviceCategory[] = [
  'smartphone',
  'wifi-router',
  'iot-module',
  'chipset-modem',
];

const CATEGORY_LABELS: Record<DeviceCategory, string> = {
  smartphone: 'Smartphone 4G/5G',
  'wifi-router': 'Router / AP Wi-Fi',
  'iot-module': 'Modul IoT / LoRa',
  'chipset-modem': 'Chipset / Modem',
};

export function DeviceExplorer({
  devices,
  bands,
  selectedBand,
  onSelectBand,
}: DeviceExplorerProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<DeviceCategory | 'all'>(
    'all',
  );
  const [onlySupportingActiveBand, setOnlySupportingActiveBand] =
    useState(false);

  const bandMap = useMemo(
    () => new Map(bands.map((band) => [band.id, band])),
    [bands],
  );

  const filteredDevices = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return devices.filter((device) => {
      if (categoryFilter !== 'all' && device.category !== categoryFilter) {
        return false;
      }
      if (
        onlySupportingActiveBand &&
        !device.supportedBandIds.includes(selectedBand.id)
      ) {
        return false;
      }
      if (needle.length === 0) {
        return true;
      }

      const bandTokens = device.supportedBandIds
        .map((id) => {
          const band = bandMap.get(id);
          return band ? `${band.id} ${band.shortLabel} ${band.band3gpp ?? ''}` : id;
        })
        .join(' ');

      const searchable = [
        device.brand,
        device.model,
        CATEGORY_LABELS[device.category],
        device.wirelessStandards.join(' '),
        device.certificationNote ?? '',
        bandTokens,
      ]
        .join(' ')
        .toLowerCase();

      return searchable.includes(needle);
    });
  }, [
    bandMap,
    categoryFilter,
    devices,
    onlySupportingActiveBand,
    query,
    selectedBand.id,
  ]);

  const hasFilter =
    query.trim().length > 0 ||
    categoryFilter !== 'all' ||
    onlySupportingActiveBand;

  const handleReset = () => {
    setQuery('');
    setCategoryFilter('all');
    setOnlySupportingActiveBand(false);
  };

  return (
    <div className="space-y-5">
      {/* Compact Search & Filter Bar */}
      <section
        aria-label="Filter katalog perangkat dan chipset"
        className="surface-tonal space-y-3 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="device-search-input" className="sr-only">
              Cari merek, model, standar nirkabel, atau band 3GPP
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="device-search-input"
              type="text"
              inputMode="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari perangkat, chipset, atau band: ESP32, SX1262, n41, Wi-Fi 7"
              autoComplete="off"
              spellCheck={false}
              className="min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle py-2 pr-11 pl-10 text-base text-ink placeholder:text-ink-muted transition-colors focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[38px] sm:text-sm"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian perangkat"
                className="absolute top-1/2 right-0 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-black/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent sm:right-0.5 sm:h-9 sm:w-9 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOnlySupportingActiveBand((prev) => !prev)}
            aria-pressed={onlySupportingActiveBand}
            className={`min-h-[44px] shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[38px] ${
              onlySupportingActiveBand
                ? 'border-accent-fill bg-accent-fill text-white'
                : 'border-border-strong bg-surface-subtle text-ink hover:border-border-control hover:bg-canvas'
            }`}
          >
            Hanya yang mendukung pita aktif ({selectedBand.shortLabel})
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div
            role="group"
            aria-label="Filter kategori perangkat"
            className="flex flex-wrap gap-1.5"
          >
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              aria-pressed={categoryFilter === 'all'}
              className={`min-h-[44px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[32px] ${
                categoryFilter === 'all'
                  ? 'border-ink bg-ink text-canvas'
                  : 'border-border bg-surface-subtle text-ink-muted hover:border-border-control hover:text-ink'
              }`}
            >
              Semua
            </button>
            {CATEGORY_ORDER.map((category) => {
              const isActive = categoryFilter === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setCategoryFilter(category)}
                  aria-pressed={isActive}
                  className={`min-h-[44px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[32px] ${
                    isActive
                      ? 'border-accent-fill bg-accent-fill text-white'
                      : 'border-border bg-surface-subtle text-ink-muted hover:border-border-control hover:text-ink'
                  }`}
                >
                  {CATEGORY_LABELS[category]}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <p aria-live="polite" className="rf-num text-xs text-ink-muted">
              <span className="font-semibold text-ink">
                {filteredDevices.length}
              </span>{' '}
              dari {devices.length} perangkat
            </p>
            {hasFilter && (
              <Button variant="ghost" size="sm" onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Hairline Device Catalog List */}
      <section
        aria-labelledby="device-catalog-heading"
        className="surface-card overflow-hidden rounded-2xl"
      >
        <div className="border-b border-border px-4 py-3 sm:px-5">
          <h3
            id="device-catalog-heading"
            className="text-sm font-semibold text-ink"
          >
            Katalog Perangkat, Router, Modul IoT &amp; Chipset
          </h3>
        </div>

        {filteredDevices.length === 0 ? (
          <div role="status" className="space-y-3 px-5 py-8 text-center">
            <p className="text-sm font-medium text-ink">
              Tidak ada perangkat yang cocok dengan filter saat ini.
            </p>
            <p className="text-xs text-ink-muted">
              {onlySupportingActiveBand
                ? `Belum ada perangkat pada katalog terkurasi ini yang mendukung ${selectedBand.name}.`
                : 'Coba kata kunci lain seperti n28, Wi-Fi 6, ESP32, atau LoRa.'}
            </p>
            <Button variant="secondary" size="sm" onClick={handleReset}>
              Reset Filter
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {filteredDevices.map((device) => {
              const supportsActive = device.supportedBandIds.includes(
                selectedBand.id,
              );
              return (
                <li
                  key={device.id}
                  className={`space-y-3 px-4 py-4 sm:px-5 ${
                    supportsActive && onlySupportingActiveBand
                      ? 'bg-accent-soft/25'
                      : ''
                  }`}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-ink">
                          {device.brand} {device.model}
                        </p>
                        {device.releaseYear && (
                          <span className="rf-num text-xs text-ink-muted">
                            {device.releaseYear}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {CATEGORY_LABELS[device.category]}
                        {device.maxEirpDbm !== undefined
                          ? ` · TX maks chipset +${device.maxEirpDbm} dBm`
                          : ''}
                      </p>
                    </div>
                    <VerificationBadge
                      status={device.provenance.status}
                      title={device.provenance.documentTitle}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {device.wirelessStandards.map((std) => (
                      <Badge key={std} variant="neutral">
                        {std}
                      </Badge>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-ink-muted">
                      Pita TASFRI 2026 yang Didukung:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {device.supportedBandIds.map((bandId) => {
                        const band = bandMap.get(bandId);
                        if (!band) {
                          return null;
                        }
                        const isCurrent = band.id === selectedBand.id;
                        return (
                          <button
                            key={band.id}
                            type="button"
                            onClick={() => onSelectBand(band)}
                            aria-pressed={isCurrent}
                            aria-label={`Pilih pita ${band.name}`}
                            className={`rf-num min-h-[44px] rounded-lg px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-md transition-[background-color,box-shadow,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[28px] sm:px-2 ${
                              isCurrent
                                ? 'bg-accent-fill text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_10px_-2px_rgba(0,98,214,0.42)] hover:bg-accent-fill-hover'
                                : 'bg-white/66 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_6px_-2px_rgba(13,19,32,0.12)] hover:bg-white/90 dark:bg-white/[0.08] dark:text-[#e2e8f0] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_-2px_rgba(0,0,0,0.45)] dark:hover:bg-white/[0.15]'
                            }`}
                          >
                            {band.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {device.certificationNote && (
                    <p className="text-xs leading-relaxed text-ink-muted">
                      <span className="font-medium text-ink">
                        Catatan Sertifikasi:
                      </span>{' '}
                      {device.certificationNote}
                    </p>
                  )}

                  <p className="text-[11px] text-ink-muted">
                    Sumber: {device.provenance.documentTitle} (
                    {device.provenance.sourceOrg}).
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
