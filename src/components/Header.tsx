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
import { EASE_EXIT, EASE_SMOOTH, SPRING_SNAPPY } from '../lib/motion';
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
  onPrefetchView?: (view: WorkspaceView) => void;
  onOpenCommandPalette: () => void;
  onOpenRegulationInfo: () => void;
  resolvedTheme: ResolvedTheme;
  onToggleTheme: () => void;
  searchTriggerRef?: RefObject<HTMLButtonElement | null>;
}

export function Header({
  activeView,
  onViewChange,
  onPrefetchView,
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
    <header className="pointer-events-none sticky top-0 z-40 px-3 pt-2.5 sm:px-5 sm:pt-3 no-print">
      <div
        className={`pointer-events-auto mx-auto w-full max-w-[1280px] rounded-[20px] sm:rounded-[24px] surface-glass ${
          isScrolled ? 'surface-glass-scrolled' : ''
        }`}
      >
      <div className="flex min-h-[54px] w-full items-center justify-between gap-2 px-3.5 sm:gap-4 sm:px-5 lg:min-h-[56px]">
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
          className="group flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl pr-1.5 text-ink transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#0d1320] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_6px_rgba(13,19,32,0.22)] transition-transform duration-200 ease-out group-hover:scale-[1.03] group-active:scale-[0.97] dark:bg-[#f3f6fa] dark:text-[#06090e]"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              aria-hidden="true"
            >
              <rect x="3" y="10" width="2" height="4" rx="1" fill="currentColor" opacity="0.42" />
              <rect x="7" y="7" width="2" height="10" rx="1" fill="currentColor" opacity="0.72" />
              <rect x="11" y="4" width="2" height="16" rx="1" className="fill-[#3898ff] dark:fill-[#0066cc]" />
              <rect x="15" y="7" width="2" height="10" rx="1" fill="currentColor" opacity="0.72" />
              <rect x="19" y="10" width="2" height="4" rx="1" fill="currentColor" opacity="0.42" />
            </svg>
          </span>
          <span className="text-[15px] leading-none font-semibold tracking-[-0.025em] sm:text-[17px]">
            spectrum-id
          </span>
        </a>

        <div
          className="hidden min-w-0 lg:flex"
          onPointerEnter={() => {
            onPrefetchView?.('planner');
            onPrefetchView?.('compare');
          }}
        >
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
            className="surface-control inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl px-2.5 text-sm text-ink-muted transition-[background-color,transform,box-shadow] duration-150 hover:bg-white/95 hover:text-ink active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[34px] sm:min-w-0 sm:px-3 sm:text-xs dark:hover:bg-white/[0.16]"
          >
            <Search
              className="h-4 w-4 shrink-0 text-ink-muted"
              aria-hidden="true"
            />
            <span className="hidden whitespace-nowrap sm:inline">
              Cari cepat
            </span>
            <kbd className="rf-num hidden rounded-md bg-slate-900/[0.05] px-1.5 py-0.5 text-[11px] leading-none font-medium text-ink-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] md:inline dark:bg-white/[0.1] dark:shadow-none">
              {shortcutLabel}
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            aria-pressed={isDark}
            title={isDark ? 'Mode terang' : 'Mode gelap'}
            className="surface-control relative inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center overflow-hidden rounded-xl text-ink transition-[background-color,transform,box-shadow] duration-150 hover:bg-white/95 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-[34px] sm:w-[34px] dark:hover:bg-white/[0.16]"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isDark ? 'dark' : 'light'}
                initial={{ opacity: 0, rotate: -32, scale: 0.78 }}
                animate={{
                  opacity: 1,
                  rotate: 0,
                  scale: 1,
                  transition: { duration: 0.24, ease: EASE_SMOOTH },
                }}
                exit={{
                  opacity: 0,
                  rotate: 32,
                  scale: 0.78,
                  transition: { duration: 0.13, ease: EASE_EXIT },
                }}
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
            className="px-2.5 sm:px-3"
          >
            <span className="sm:hidden">Regulasi</span>
            <span className="hidden sm:inline">Info Regulasi</span>
          </Button>
        </div>
      </div>

      <div className="hidden justify-center border-t border-black/[0.06] px-4 py-1.5 md:flex lg:hidden sm:px-6 dark:border-white/[0.08]">
        <SegmentedControl
          layoutId="workspace-nav-tablet"
          options={WORKSPACE_SEGMENT_OPTIONS}
          value={activeView}
          onChange={onViewChange}
          ariaLabel="Navigasi workspace tablet"
          size="sm"
        />
      </div>
      </div>
    </header>
  );
}

export interface MobileWorkspaceNavProps {
  activeView: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
  onPrefetchView?: (view: WorkspaceView) => void;
}

export function MobileWorkspaceNav({
  activeView,
  onViewChange,
  onPrefetchView,
}: MobileWorkspaceNavProps) {
  return (
    <nav
      aria-label="Navigasi workspace seluler"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-[24px] surface-glass !bg-white/62 dark:!bg-[#0d1626]/62 md:hidden no-print"
    >
      <div className="grid grid-cols-4 px-1.5">
        {WORKSPACE_NAV_ITEMS.map((item) => {
          const isActive = item.id === activeView;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onViewChange(item.id)}
              onPointerEnter={() => onPrefetchView?.(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[54px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 py-1.5 text-[11px] leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${
                isActive
                  ? 'font-semibold text-accent'
                  : 'font-semibold text-ink/85 hover:text-ink active:bg-black/5 dark:text-[#d8e1ee] dark:hover:text-white dark:active:bg-white/10'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="mobile-nav-indicator"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-x-1 inset-y-1 -z-10 rounded-[16px] bg-white/85 shadow-[0_1px_4px_rgba(13,19,32,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] dark:bg-white/[0.12] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]"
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
