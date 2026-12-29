import {
  Compass,
  Database,
  GitCompareArrows,
  Layers,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, type RefObject, useEffect, useState } from 'react';
import type { ResolvedTheme } from '../hooks/useTheme';
import type { WorkspaceView } from '../types/spectrum';
import { Button } from './ui/Button';
import {
  SegmentedControl,
  type SegmentedControlOption,
} from './ui/SegmentedControl';

export interface WorkspaceNavItem {
  id: WorkspaceView;
  label: string;
  mobileLabel: string;
  description: string;
  keywords: readonly string[];
  icon: ReactNode;
}

export const WORKSPACE_NAV_ITEMS: readonly WorkspaceNavItem[] = [
  {
    id: 'spectrum',
    label: 'Spektrum',
    mobileLabel: 'Spektrum',
    description: 'Peta alokasi TASFRI 2026 dan lembar spesifikasi pita',
    keywords: ['spektrum', 'tasfri', 'peta', 'alokasi', 'pita', 'frekuensi'],
    icon: <Layers className="h-[18px] w-[18px]" aria-hidden="true" />,
  },
  {
    id: 'planner',
    label: 'Link Planner',
    mobileLabel: 'Planner',
    description: 'Kalkulator propagasi FSPL dan kerangka link planning v3',
    keywords: [
      'planner',
      'link',
      'kalkulator',
      'fspl',
      'propagasi',
      'fresnel',
      'peta',
    ],
    icon: <Compass className="h-[18px] w-[18px]" aria-hidden="true" />,
  },
  {
    id: 'compare',
    label: 'Pembanding',
    mobileLabel: 'Banding',
    description: 'Perbandingan dua pita side-by-side dan kurva overlay FSPL',
    keywords: ['pembanding', 'banding', 'compare', 'delta', 'selisih', 'overlay'],
    icon: <GitCompareArrows className="h-[18px] w-[18px]" aria-hidden="true" />,
  },
  {
    id: 'intelligence',
    label: 'Intelijen RF',
    mobileLabel: 'Intelijen',
    description: 'Kerangka direktori operator Indonesia dan perangkat GTRID-Lite',
    keywords: [
      'intelijen',
      'operator',
      'perangkat',
      'router',
      'chipset',
      'gtrid',
      'telkomsel',
      'indosat',
      'xlsmart',
    ],
    icon: <Database className="h-[18px] w-[18px]" aria-hidden="true" />,
  },
];

const WORKSPACE_SEGMENT_OPTIONS: readonly SegmentedControlOption<WorkspaceView>[] =
  WORKSPACE_NAV_ITEMS.map((item) => ({
    value: item.id,
    label: item.label,
    tabId: `workspace-tab-${item.id}`,
    controlsId: `workspace-panel-${item.id}`,
  }));

function getIsMacPlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const platform = navigator.platform || navigator.userAgent || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export interface HeaderProps {
  activeView: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
  onOpenCommandPalette: () => void;
  onOpenRegulationInfo: () => void;
  resolvedTheme: ResolvedTheme;
  onToggleTheme: () => void;
  searchTriggerRef?: RefObject<HTMLButtonElement | null>;
}

export function Header({
  activeView,
  onViewChange,
  onOpenCommandPalette,
  onOpenRegulationInfo,
  resolvedTheme,
  onToggleTheme,
  searchTriggerRef,
}: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const updateScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);

  const isMac = getIsMacPlatform();
  const shortcutLabel = isMac ? '⌘K' : 'Ctrl K';
  const ariaShortcut = isMac ? 'Meta+K' : 'Control+K';
  const isDark = resolvedTheme === 'dark';

  return (
    <header
      className={`sticky top-0 z-40 surface-glass no-print ${
        isScrolled ? 'surface-glass-scrolled' : ''
      }`}
    >
      <div className="mx-auto flex min-h-[60px] w-full max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
        <a
          href="?view=spectrum"
          onClick={(event) => {
            if (
              !event.metaKey &&
              !event.ctrlKey &&
              !event.shiftKey &&
              !event.altKey
            ) {
              event.preventDefault();
              onViewChange('spectrum');
            }
          }}
          className="flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl pr-1.5 text-ink transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#1d1d1f] text-white shadow-[0_1px_2px_rgba(0,0,0,0.18)] dark:bg-[#f5f5f7] dark:text-[#0b0b0d]"
          >
            <svg
              viewBox="0 0 20 20"
              className="h-4.5 w-4.5"
              fill="none"
              aria-hidden="true"
            >
              <rect x="2.2" y="9" width="1.5" height="2" rx="0.75" fill="currentColor" opacity="0.65" />
              <rect x="4.9" y="6.5" width="1.5" height="7" rx="0.75" fill="currentColor" opacity="0.82" />
              <rect x="7.6" y="3.5" width="1.5" height="13" rx="0.75" fill="currentColor" />
              <rect x="10.3" y="5.5" width="1.5" height="9" rx="0.75" fill="currentColor" />
              <rect x="13" y="7" width="1.5" height="6" rx="0.75" fill="currentColor" opacity="0.82" />
              <rect x="15.7" y="8.8" width="1.5" height="2.4" rx="0.75" fill="currentColor" opacity="0.65" />
            </svg>
          </span>
          <span className="text-[17px] leading-none font-semibold tracking-[-0.025em]">
            spectrum-id
          </span>
          <span className="rf-num hidden rounded-lg border border-border bg-black/[0.03] px-2 py-0.5 text-[11px] leading-tight font-medium text-ink-muted xl:inline dark:bg-white/[0.06]">
            TASFRI 2026
          </span>
        </a>

        <div className="hidden min-w-0 lg:flex">
          <SegmentedControl
            layoutId="workspace-nav-desktop"
            options={WORKSPACE_SEGMENT_OPTIONS}
            value={activeView}
            onChange={onViewChange}
            ariaLabel="Navigasi workspace utama"
            size="sm"
          />
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            ref={searchTriggerRef}
            type="button"
            onClick={onOpenCommandPalette}
            aria-label={`Buka pencarian cepat (${shortcutLabel})`}
            aria-keyshortcuts={ariaShortcut}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface/75 px-2.5 text-sm text-ink-muted transition-colors hover:border-border-control hover:bg-surface hover:text-ink active:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[34px] sm:min-w-0 sm:px-3 sm:text-xs dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
          >
            <Search
              className="h-4 w-4 shrink-0 text-ink-muted"
              aria-hidden="true"
            />
            <span className="hidden whitespace-nowrap sm:inline">
              Cari cepat
            </span>
            <kbd className="rf-num hidden rounded-md border border-border bg-surface/90 px-1.5 py-0.5 text-[11px] leading-none font-medium text-ink-muted md:inline dark:bg-surface-elevated">
              {shortcutLabel}
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            aria-pressed={isDark}
            title={isDark ? 'Mode terang' : 'Mode gelap'}
            className="relative inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border-strong bg-surface/75 text-ink transition-colors hover:border-border-control hover:bg-surface active:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-[34px] sm:w-[34px] dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isDark ? 'dark' : 'light'}
                initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center justify-center"
              >
                {isDark ? (
                  <Sun className="h-4 w-4 text-[#fcd34d]" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 text-ink" aria-hidden="true" />
                )}
              </motion.span>
            </AnimatePresence>
          </button>

          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenRegulationInfo}
            aria-label="Buka informasi sumber regulasi TASFRI 2026"
          >
            <span className="sm:hidden">Regulasi</span>
            <span className="hidden sm:inline">Info Regulasi</span>
          </Button>
        </div>
      </div>

      <div className="hidden justify-center border-t border-border/70 px-4 py-2 md:flex lg:hidden sm:px-6">
        <SegmentedControl
          layoutId="workspace-nav-tablet"
          options={WORKSPACE_SEGMENT_OPTIONS}
          value={activeView}
          onChange={onViewChange}
          ariaLabel="Navigasi workspace tablet"
          size="sm"
        />
      </div>
    </header>
  );
}

export interface MobileWorkspaceNavProps {
  activeView: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
}

export function MobileWorkspaceNav({
  activeView,
  onViewChange,
}: MobileWorkspaceNavProps) {
  return (
    <nav
      aria-label="Navigasi workspace seluler"
      className="fixed inset-x-0 bottom-0 z-40 surface-glass border-t border-border pb-[env(safe-area-inset-bottom)] md:hidden no-print"
    >
      <div className="grid grid-cols-4">
        {WORKSPACE_NAV_ITEMS.map((item) => {
          const isActive = item.id === activeView;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onViewChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${
                isActive
                  ? 'font-semibold text-accent'
                  : 'font-medium text-ink-muted hover:text-ink active:bg-canvas/60'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="mobile-nav-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  aria-hidden="true"
                  className="absolute inset-x-4 top-0 h-[2px] rounded-b-full bg-accent"
                />
              )}
              {item.icon}
              <span className="truncate">{item.mobileLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
