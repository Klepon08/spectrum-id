import { ArrowRight, BookOpen, Compass, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { SERVICE_CATEGORY_META } from '../data/spectrumBands';
import {
  findMatchingBands,
  findNearestBands,
  formatFrequency,
  parseFrequencyInput,
} from '../lib/rfMath';
import type { SpectrumBand, WorkspaceView } from '../types/spectrum';
import { WORKSPACE_NAV_ITEMS } from './Header';
import { Badge } from './ui/Badge';

const FEATURED_BAND_IDS = [
  'cell-n28-700',
  'cell-n41-2600',
  'iot-lora-920',
  'wifi-2g4',
  'wifi-5g-5800',
  'sat-ka-dl',
] as const;

const QUICK_FALLBACK_QUERIES = [
  '703 MHz',
  '2400 MHz',
  '3500 MHz',
  'n41',
] as const;

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  badge?: ReactNode;
  icon: ReactNode;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  bands: readonly SpectrumBand[];
  activeView: WorkspaceView;
  selectedBandId: string;
  onSelectWorkspace: (view: WorkspaceView) => void;
  onSelectBand: (band: SpectrumBand) => void;
  onOpenRegulationInfo: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}

function buildBandSubtitle(band: SpectrumBand): string {
  const range = `${formatFrequency(band.minMHz)} - ${formatFrequency(band.maxMHz)}`;
  const metaParts = [range, band.region];
  if (band.band3gpp) {
    metaParts.push(band.band3gpp);
  }
  return metaParts.join(' · ');
}

export function CommandPalette({
  isOpen,
  onClose,
  bands,
  activeView,
  selectedBandId,
  onSelectWorkspace,
  onSelectBand,
  onOpenRegulationInfo,
  returnFocusRef,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const trimmedQuery = query.trim();
  const parsedFreqMHz = useMemo(
    () => parseFrequencyInput(trimmedQuery),
    [trimmedQuery],
  );

  const { items, freqNotice } = useMemo(() => {
    const resultItems: PaletteItem[] = [];
    let notice: string | null = null;
    const lowerQuery = trimmedQuery.toLowerCase();

    const makeBandItem = (band: SpectrumBand, group: string): PaletteItem => {
      const catMeta = SERVICE_CATEGORY_META[band.category];
      const isSelected = band.id === selectedBandId;
      return {
        id: `${group}-${band.id}`,
        group,
        title: band.name,
        subtitle: buildBandSubtitle(band),
        badge: isSelected ? (
          <Badge variant="accent">Terpilih</Badge>
        ) : band.is5gPriorityIndonesia ? (
          <Badge variant="neutral" mono>
            5G
          </Badge>
        ) : (
          <Badge variant={band.category} dot>
            {catMeta.shortLabel}
          </Badge>
        ),
        icon: (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-canvas"
            aria-hidden="true"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: catMeta.hex }}
            />
          </span>
        ),
        onSelect: () => {
          onSelectBand(band);
          onClose();
        },
      };
    };

    if (trimmedQuery.length === 0) {
      for (const workspace of WORKSPACE_NAV_ITEMS) {
        const isCurrent = workspace.id === activeView;
        resultItems.push({
          id: `workspace-${workspace.id}`,
          group: 'Workspace',
          title: workspace.label,
          subtitle: workspace.description,
          badge: isCurrent ? <Badge variant="accent">Aktif</Badge> : undefined,
          icon: (
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink-muted"
              aria-hidden="true"
            >
              {workspace.icon}
            </span>
          ),
          onSelect: () => {
            onSelectWorkspace(workspace.id);
            onClose();
          },
        });
      }

      const featuredBands = FEATURED_BAND_IDS.map((id) =>
        bands.find((band) => band.id === id),
      ).filter((band): band is SpectrumBand => band !== undefined);

      for (const band of featuredBands) {
        resultItems.push(makeBandItem(band, 'Pita Pilihan'));
      }

      resultItems.push({
        id: 'action-regulation',
        group: 'Referensi',
        title: 'Info Regulasi TASFRI 2026',
        subtitle: 'Sumber hukum Permenkomdigi No. 8 Tahun 2026 dan skema izin',
        icon: (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink-muted"
            aria-hidden="true"
          >
            <BookOpen className="h-[18px] w-[18px]" />
          </span>
        ),
        onSelect: () => {
          onClose();
          onOpenRegulationInfo();
        },
      });

      return { items: resultItems, freqNotice: notice };
    }

    if (parsedFreqMHz !== null) {
      const exactMatches = findMatchingBands(bands, trimmedQuery, 'all', 'all');
      if (exactMatches.length > 0) {
        notice = `Frekuensi ${formatFrequency(parsedFreqMHz)} cocok pada ${exactMatches.length} pita TASFRI 2026.`;
        for (const band of exactMatches) {
          resultItems.push(
            makeBandItem(band, `Cocok untuk ${formatFrequency(parsedFreqMHz)}`),
          );
        }
      } else {
        const nearest = findNearestBands(bands, parsedFreqMHz, 3);
        notice = `Frekuensi ${formatFrequency(parsedFreqMHz)} tidak berada di rentang pita dataset ini. Menampilkan pita terdekat.`;
        for (const band of nearest) {
          resultItems.push(
            makeBandItem(
              band,
              `Pita Terdekat untuk ${formatFrequency(parsedFreqMHz)}`,
            ),
          );
        }
      }

      resultItems.push({
        id: 'action-open-planner',
        group: 'Aksi Cepat',
        title: 'Buka Link Planner RF',
        subtitle: 'Hitung redaman ruang bebas (FSPL) untuk frekuensi yang dipilih',
        icon: (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink-muted"
            aria-hidden="true"
          >
            <Compass className="h-[18px] w-[18px]" />
          </span>
        ),
        onSelect: () => {
          onSelectWorkspace('planner');
          onClose();
        },
      });

      return { items: resultItems, freqNotice: notice };
    }

    const matchingWorkspaces = WORKSPACE_NAV_ITEMS.filter(
      (workspace) =>
        workspace.label.toLowerCase().includes(lowerQuery) ||
        workspace.description.toLowerCase().includes(lowerQuery) ||
        workspace.keywords.some((keyword) => keyword.includes(lowerQuery)),
    );

    for (const workspace of matchingWorkspaces) {
      const isCurrent = workspace.id === activeView;
      resultItems.push({
        id: `workspace-${workspace.id}`,
        group: 'Workspace',
        title: workspace.label,
        subtitle: workspace.description,
        badge: isCurrent ? <Badge variant="accent">Aktif</Badge> : undefined,
        icon: (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink-muted"
            aria-hidden="true"
          >
            {workspace.icon}
          </span>
        ),
        onSelect: () => {
          onSelectWorkspace(workspace.id);
          onClose();
        },
      });
    }

    const matchingBands = findMatchingBands(bands, trimmedQuery, 'all', 'all').slice(
      0,
      8,
    );
    for (const band of matchingBands) {
      resultItems.push(makeBandItem(band, 'Pita Frekuensi'));
    }

    if (
      'regulasi'.includes(lowerQuery) ||
      'tasfri'.includes(lowerQuery) ||
      'komdigi'.includes(lowerQuery) ||
      'izin'.includes(lowerQuery) ||
      'referensi'.includes(lowerQuery)
    ) {
      resultItems.push({
        id: 'action-regulation',
        group: 'Referensi',
        title: 'Info Regulasi TASFRI 2026',
        subtitle: 'Sumber hukum Permenkomdigi No. 8 Tahun 2026 dan skema izin',
        icon: (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink-muted"
            aria-hidden="true"
          >
            <BookOpen className="h-[18px] w-[18px]" />
          </span>
        ),
        onSelect: () => {
          onClose();
          onOpenRegulationInfo();
        },
      });
    }

    return { items: resultItems, freqNotice: notice };
  }, [
    activeView,
    bands,
    onClose,
    onOpenRegulationInfo,
    onSelectBand,
    onSelectWorkspace,
    parsedFreqMHz,
    selectedBandId,
    trimmedQuery,
  ]);

  const groupedItems = useMemo(() => {
    const groups: { name: string; entries: { item: PaletteItem; index: number }[] }[] =
      [];
    items.forEach((item, index) => {
      const existing = groups.find((entry) => entry.name === item.group);
      if (existing) {
        existing.entries.push({ item, index });
      } else {
        groups.push({ name: item.group, entries: [{ item, index }] });
      }
    });
    return groups;
  }, [items]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setActiveIndex(0);
      return;
    }

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', handleGlobalKeyDown);
      document.body.style.overflow = previousOverflow;
      const target = returnFocusRef?.current ?? previouslyFocused;
      target?.focus();
    };
  }, [isOpen, onClose, returnFocusRef]);

  useEffect(() => {
    setActiveIndex(0);
  }, [trimmedQuery]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const activeEl = optionRefs.current[activeIndex];
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  const safeActiveIndex =
    items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;
  const activeOptionId =
    items.length > 0 ? `cmd-option-${items[safeActiveIndex].id}` : undefined;

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (items.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      items[safeActiveIndex]?.onSelect();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="command-palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-3 pt-[10vh] pb-6 sm:px-4 sm:pt-[14vh] dark:bg-black/65 no-print"
          onClick={onClose}
        >
          <motion.div
            key="command-palette-dialog"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="command-palette-title"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(event) => event.stopPropagation()}
            className="surface-elevated flex w-full max-w-xl flex-col overflow-hidden rounded-2xl"
          >
            <h2 id="command-palette-title" className="sr-only">
              Pencarian cepat frekuensi, pita TASFRI, dan workspace
            </h2>

            <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
              <Search
                className="h-4 w-4 shrink-0 text-ink-muted"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls="command-palette-listbox"
                aria-activedescendant={activeOptionId}
                aria-label="Cari frekuensi, pita spektrum, atau workspace"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Ketik frekuensi (2400, 3500 MHz), pita (n41), atau workspace"
                autoComplete="off"
                spellCheck={false}
                className="min-h-[36px] w-full min-w-0 bg-transparent text-base text-ink placeholder:text-ink-muted focus:outline-none sm:text-sm"
              />

              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Hapus kata kunci"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pencarian cepat"
                className="rf-num inline-flex min-h-[36px] shrink-0 items-center rounded-lg border border-border bg-surface-subtle px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:border-border-control hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Esc
              </button>
            </div>

            {freqNotice && (
              <div
                role="status"
                className="border-b border-border bg-accent-soft/80 px-4 py-2 text-xs text-accent-ink"
              >
                {freqNotice}
              </div>
            )}

            <div
              id="command-palette-listbox"
              role="listbox"
              aria-label="Hasil pencarian cepat"
              className="max-h-[min(58dvh,420px)] overflow-y-auto px-2 py-2"
            >
              {items.length > 0 ? (
                groupedItems.map((group) => (
                  <div key={group.name} className="mb-2 last:mb-0">
                    <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold text-ink-muted">
                      {group.name}
                    </p>
                    {group.entries.map(({ item, index }) => {
                      const isActive = index === safeActiveIndex;
                      return (
                        <button
                          key={item.id}
                          id={`cmd-option-${item.id}`}
                          ref={(el) => {
                            optionRefs.current[index] = el;
                          }}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={item.onSelect}
                          className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${
                            isActive
                              ? 'bg-accent-soft text-ink'
                              : 'bg-transparent text-ink hover:bg-surface-subtle'
                          }`}
                        >
                          {item.icon}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-ink">
                              {item.title}
                            </span>
                            <span className="rf-num block truncate text-xs text-ink-muted">
                              {item.subtitle}
                            </span>
                          </span>
                          {item.badge && (
                            <span className="shrink-0">{item.badge}</span>
                          )}
                          {isActive && (
                            <ArrowRight
                              className="h-4 w-4 shrink-0 text-accent"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              ) : (
                <div className="space-y-3 px-3 py-8 text-center">
                  <p className="text-sm font-medium text-ink">
                    Tidak ada hasil untuk &quot;{trimmedQuery}&quot;.
                  </p>
                  <p className="text-xs text-ink-muted">
                    Coba masukkan angka frekuensi (MHz/GHz), kode 3GPP, atau
                    nama workspace.
                  </p>
                  <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                    {QUICK_FALLBACK_QUERIES.map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => {
                          setQuery(example);
                          inputRef.current?.focus();
                        }}
                        className="rf-num min-h-[36px] rounded-lg border border-border bg-surface-subtle px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-border-control hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {example}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle px-4 py-2 text-[11px] text-ink-muted">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  <kbd className="rf-num rounded border border-border bg-surface px-1 py-0.5 text-ink">
                    ↑↓
                  </kbd>{' '}
                  Navigasi
                </span>
                <span>
                  <kbd className="rf-num rounded border border-border bg-surface px-1 py-0.5 text-ink">
                    Enter
                  </kbd>{' '}
                  Buka
                </span>
                <span>
                  <kbd className="rf-num rounded border border-border bg-surface px-1 py-0.5 text-ink">
                    Esc
                  </kbd>{' '}
                  Tutup
                </span>
              </div>
              <span className="rf-num">{items.length} hasil</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
