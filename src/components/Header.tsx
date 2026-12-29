import { Info, Radio } from 'lucide-react';

export interface HeaderProps {
  onOpenRegulationInfo?: () => void;
}

export function Header({ onOpenRegulationInfo }: HeaderProps) {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cat-cellular-border bg-cat-cellular-soft text-cat-cellular"
            aria-hidden="true"
          >
            <Radio className="h-5 w-5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h1 className="rf-num text-base font-semibold tracking-tight text-ink sm:text-lg">
                spectrum-id
              </h1>
              <span className="rf-num inline-flex items-center rounded border border-border bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-muted">
                TASFRI 2026
              </span>
            </div>
            <p className="text-xs leading-snug text-ink-muted sm:text-sm">
              Referensi TASFRI 2026 · Permenkomdigi No. 8 Tahun 2026
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRegulationInfo}
          aria-label="Informasi sumber regulasi TASFRI 2026"
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular sm:text-sm"
        >
          <Info className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          <span>Info Regulasi</span>
        </button>
      </div>
    </header>
  );
}
