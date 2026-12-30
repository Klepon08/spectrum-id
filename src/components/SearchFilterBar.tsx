import {
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import {
  LICENSE_TYPE_META,
  SERVICE_CATEGORY_META,
} from "../data/spectrumBands";
import { POPOVER_MOTION, TRANSITION_BACKDROP } from "../lib/motion";
import { formatFrequency, parseFrequencyInput } from "../lib/rfMath";
import type { LicenseType, ServiceCategory } from "../types/spectrum";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";

export interface SearchFilterBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  categoryFilter: ServiceCategory | "all";
  onCategoryChange: (category: ServiceCategory | "all") => void;
  licenseFilter: LicenseType | "all";
  onLicenseChange: (license: LicenseType | "all") => void;
  matchedCount: number;
  totalCount: number;
  onReset: () => void;
}

const CATEGORY_ORDER: readonly ServiceCategory[] = [
  "cellular",
  "class-license",
  "broadcast",
  "satellite",
  "aviation-maritime",
];

const CATEGORY_LABEL: Record<ServiceCategory, string> = {
  cellular: "Seluler",
  "class-license": "Izin Kelas / IoT",
  broadcast: "Penyiaran",
  satellite: "Satelit",
  "aviation-maritime": "Aviasi / Maritim",
};

const LICENSE_ORDER: readonly LicenseType[] = [
  "izin-pita",
  "isr",
  "izin-kelas",
];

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
    categoryFilter !== "all" ||
    licenseFilter !== "all";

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
          className="surface-control min-h-[44px] w-full rounded-xl py-2 pr-12 pl-10 text-base text-ink placeholder:text-ink-muted transition-[box-shadow,background-color] focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[38px] sm:pr-11 sm:text-sm"
        />
        {query.length > 0 && (
          <button
            type="button"
            onClick={() => onQueryChange("")}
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
              onCategoryChange(event.target.value as ServiceCategory | "all")
            }
            className="surface-control min-h-[44px] w-full min-w-0 rounded-xl px-3 py-1.5 text-base font-medium text-ink transition-[box-shadow,background-color] focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[38px] sm:text-xs lg:w-auto"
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
              onLicenseChange(event.target.value as LicenseType | "all")
            }
            className="surface-control min-h-[44px] w-full min-w-0 rounded-xl px-3 py-1.5 text-base font-medium text-ink transition-[box-shadow,background-color] focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[38px] sm:text-xs lg:w-auto"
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

export interface CompactFilterPopoverProps {
  categoryFilter: ServiceCategory | "all";
  onCategoryChange: (category: ServiceCategory | "all") => void;
  licenseFilter: LicenseType | "all";
  onLicenseChange: (license: LicenseType | "all") => void;
  matchedCount: number;
  totalCount: number;
  hasQuery: boolean;
  onReset: () => void;
  onJumpToSearch: () => void;
}

/**
 * Compact top-right filter control for band category and license facets.
 * Renders an anchored popover on tablet/desktop and a bottom sheet on mobile.
 */
export function CompactFilterPopover({
  categoryFilter,
  onCategoryChange,
  licenseFilter,
  onLicenseChange,
  matchedCount,
  totalCount,
  hasQuery,
  onReset,
  onJumpToSearch,
}: CompactFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const activeFacetCount =
    (categoryFilter !== "all" ? 1 : 0) +
    (licenseFilter !== "all" ? 1 : 0) +
    (hasQuery ? 1 : 0);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        containerRef.current &&
        !containerRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [isOpen]);

  const panelContent = (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-ink">Filter Pita TASFRI</p>
          <p
            aria-live="polite"
            className="rf-num mt-0.5 text-[11px] font-medium text-ink/80"
          >
            Menampilkan {matchedCount} dari {totalCount} pita
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsOpen(false);
            triggerRef.current?.focus();
          }}
          aria-label="Tutup filter pita"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-white/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:hidden dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-3.5">
        <div>
          <p className="mb-2 text-xs font-semibold text-ink">Kategori Dinas</p>
          <div
            role="group"
            aria-label="Filter kategori dinas radio"
            className="flex flex-wrap gap-1.5"
          >
            <button
              type="button"
              onClick={() => onCategoryChange('all')}
              aria-pressed={categoryFilter === 'all'}
              className={`min-h-[36px] rounded-xl px-2.5 py-1 text-xs font-medium backdrop-blur-md transition-[background-color,box-shadow,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[30px] ${
                categoryFilter === 'all'
                  ? 'bg-accent-fill text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_10px_-2px_rgba(0,98,214,0.42)] hover:bg-accent-fill-hover'
                  : 'bg-white/66 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_6px_-2px_rgba(13,19,32,0.12)] hover:bg-white/90 dark:bg-white/[0.08] dark:text-[#e2e8f0] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_-2px_rgba(0,0,0,0.45)] dark:hover:bg-white/[0.15]'
              }`}
            >
              Semua
            </button>
            {CATEGORY_ORDER.map((categoryId) => {
              const isSelected = categoryFilter === categoryId;
              const catMeta = SERVICE_CATEGORY_META[categoryId];
              return (
                <button
                  key={categoryId}
                  type="button"
                  onClick={() => onCategoryChange(categoryId)}
                  aria-pressed={isSelected}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-medium backdrop-blur-md transition-[background-color,box-shadow,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[30px] ${
                    isSelected
                      ? 'bg-accent-fill text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_10px_-2px_rgba(0,98,214,0.42)] hover:bg-accent-fill-hover'
                      : 'bg-white/66 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_6px_-2px_rgba(13,19,32,0.12)] hover:bg-white/90 dark:bg-white/[0.08] dark:text-[#e2e8f0] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_-2px_rgba(0,0,0,0.45)] dark:hover:bg-white/[0.15]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: catMeta.hex }}
                  />
                  <span>
                    {CATEGORY_LABEL[categoryId] ?? catMeta.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-ink">Skema Izin</p>
          <div
            role="group"
            aria-label="Filter skema perizinan"
            className="flex flex-wrap gap-1.5"
          >
            <button
              type="button"
              onClick={() => onLicenseChange('all')}
              aria-pressed={licenseFilter === 'all'}
              className={`min-h-[36px] rounded-xl px-2.5 py-1 text-xs font-medium backdrop-blur-md transition-[background-color,box-shadow,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[30px] ${
                licenseFilter === 'all'
                  ? 'bg-accent-fill text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_10px_-2px_rgba(0,98,214,0.42)] hover:bg-accent-fill-hover'
                  : 'bg-white/66 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_6px_-2px_rgba(13,19,32,0.12)] hover:bg-white/90 dark:bg-white/[0.08] dark:text-[#e2e8f0] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_-2px_rgba(0,0,0,0.45)] dark:hover:bg-white/[0.15]'
              }`}
            >
              Semua Izin
            </button>
            {LICENSE_ORDER.map((licenseId) => {
              const isSelected = licenseFilter === licenseId;
              return (
                <button
                  key={licenseId}
                  type="button"
                  onClick={() => onLicenseChange(licenseId)}
                  aria-pressed={isSelected}
                  className={`min-h-[36px] rounded-xl px-2.5 py-1 text-xs font-medium backdrop-blur-md transition-[background-color,box-shadow,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[30px] ${
                    isSelected
                      ? 'bg-accent-fill text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_10px_-2px_rgba(0,98,214,0.42)] hover:bg-accent-fill-hover'
                      : 'bg-white/66 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_6px_-2px_rgba(13,19,32,0.12)] hover:bg-white/90 dark:bg-white/[0.08] dark:text-[#e2e8f0] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_-2px_rgba(0,0,0,0.45)] dark:hover:bg-white/[0.15]'
                  }`}
                >
                  {LICENSE_TYPE_META[licenseId].shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
        <Button
          variant="secondary"
          size="sm"
          disabled={activeFacetCount === 0}
          onClick={onReset}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setIsOpen(false);
            onJumpToSearch();
          }}
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Cari di Daftar</span>
        </Button>
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative z-30">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={
          activeFacetCount > 0
            ? `Buka filter pita spektrum (${activeFacetCount} filter aktif)`
            : `Buka filter ${totalCount} pita spektrum`
        }
        className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[34px] ${
          isOpen || activeFacetCount > 0
            ? "bg-accent-soft/80 text-accent-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_10px_-2px_rgba(0,98,214,0.3)] backdrop-blur-md dark:bg-sky-400/[0.18] dark:text-[#bae6fd] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_12px_-2px_rgba(56,189,248,0.34)]"
            : "surface-control text-ink hover:bg-white/95 dark:hover:bg-white/[0.16]"
        }`}
      >
        <SlidersHorizontal
          className="h-3.5 w-3.5 shrink-0"
          aria-hidden="true"
        />
        <span>
          Filter{" "}
          <span className="rf-num">
            {activeFacetCount > 0
              ? `(${activeFacetCount})`
              : `${totalCount} Pita`}
          </span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Mobile backdrop sheet overlay (Apple HIG compact presentation) */}
            <motion.div
              key="filter-sheet-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={TRANSITION_BACKDROP}
              onClick={() => {
                setIsOpen(false);
                triggerRef.current?.focus();
              }}
              className="fixed inset-0 z-40 bg-black/35 sm:hidden dark:bg-black/60"
            />
            <motion.div
              key="filter-popover-panel"
              role="dialog"
              aria-label="Filter kategori dan skema izin spektrum"
              {...POPOVER_MOTION}
              className="surface-elevated fixed inset-x-3 bottom-20 z-50 origin-bottom rounded-[22px] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:bottom-auto sm:mt-2 sm:w-[320px] sm:origin-top-right sm:pb-4"
            >
              {panelContent}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
