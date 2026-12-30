import { RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LICENSE_TYPE_META } from '../data/spectrumBands';
import { formatFrequency } from '../lib/rfMath';
import type {
  OperatorSpectrumHolding,
  SpectrumBand,
  TelecomOperator,
} from '../types/spectrum';
import { Badge, VerificationBadge } from './ui/Badge';
import { Button } from './ui/Button';

export interface OperatorExplorerProps {
  operators: readonly TelecomOperator[];
  holdings: readonly OperatorSpectrumHolding[];
  bands: readonly SpectrumBand[];
  selectedBand: SpectrumBand;
  onSelectBand: (band: SpectrumBand) => void;
}

const HOLDING_STATUS_META: Record<
  OperatorSpectrumHolding['status'],
  { label: string; variant: 'success' | 'warning' | 'historical' }
> = {
  ACTIVE: { label: 'Aktif', variant: 'success' },
  TRANSITION: { label: 'Transisi', variant: 'warning' },
  HISTORICAL: { label: 'Historis', variant: 'historical' },
};

export function OperatorExplorer({
  operators,
  holdings,
  bands,
  selectedBand,
  onSelectBand,
}: OperatorExplorerProps) {
  const [selectedOperatorId, setSelectedOperatorId] = useState<string>('all');
  const [onlyActiveBand, setOnlyActiveBand] = useState(false);
  const [showHistorical, setShowHistorical] = useState(false);

  const operatorMap = useMemo(
    () => new Map(operators.map((op) => [op.id, op])),
    [operators],
  );
  const bandMap = useMemo(
    () => new Map(bands.map((band) => [band.id, band])),
    [bands],
  );

  const visibleOperators = useMemo(
    () =>
      operators.filter((op) => {
        const isHist = op.provenance.status === 'HISTORICAL';
        if (isHist && !showHistorical && selectedOperatorId !== op.id) {
          return false;
        }
        return selectedOperatorId === 'all' || op.id === selectedOperatorId;
      }),
    [operators, selectedOperatorId, showHistorical],
  );

  const filterableOperators = useMemo(
    () =>
      operators.filter(
        (op) => showHistorical || op.provenance.status !== 'HISTORICAL',
      ),
    [operators, showHistorical],
  );

  const filteredHoldings = useMemo(
    () =>
      holdings.filter((holding) => {
        const op = operatorMap.get(holding.operatorId);
        if (!op) {
          return false;
        }
        if (holding.status === 'HISTORICAL' && !showHistorical) {
          if (selectedOperatorId !== holding.operatorId) {
            return false;
          }
        }
        if (
          selectedOperatorId !== 'all' &&
          holding.operatorId !== selectedOperatorId
        ) {
          return false;
        }
        if (onlyActiveBand && holding.bandId !== selectedBand.id) {
          return false;
        }
        return true;
      }),
    [
      holdings,
      onlyActiveBand,
      operatorMap,
      selectedBand.id,
      selectedOperatorId,
      showHistorical,
    ],
  );

  const handleResetFilters = () => {
    setSelectedOperatorId('all');
    setOnlyActiveBand(false);
    setShowHistorical(false);
  };

  const hasFilter =
    selectedOperatorId !== 'all' || onlyActiveBand || showHistorical;

  return (
    <div className="space-y-5">
      {/* Compact Controls Toolbar */}
      <section
        aria-label="Filter operator dan pita spektrum"
        className="surface-tonal rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="operator-filter-select" className="sr-only">
              Filter operator telekomunikasi
            </label>
            <select
              id="operator-filter-select"
              value={selectedOperatorId}
              onChange={(event) => setSelectedOperatorId(event.target.value)}
              className="surface-control min-h-[44px] rounded-xl px-3 py-1.5 text-base font-medium text-ink transition-[box-shadow,background-color] focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
            >
              <option value="all">
                {showHistorical
                  ? 'Semua Operator (Termasuk Historis)'
                  : 'Semua Operator Aktif'}
              </option>
              {filterableOperators.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.brandName} ({op.legalEntityName})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyActiveBand((prev) => !prev)}
              aria-pressed={onlyActiveBand}
              className={`min-h-[44px] rounded-xl px-3 py-1.5 text-xs font-medium backdrop-blur-md transition-[background-color,box-shadow,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[36px] ${
                onlyActiveBand
                  ? 'bg-accent-fill text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_10px_-2px_rgba(0,98,214,0.42)] hover:bg-accent-fill-hover'
                  : 'bg-white/66 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_6px_-2px_rgba(13,19,32,0.12)] hover:bg-white/90 dark:bg-white/[0.08] dark:text-[#e2e8f0] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_-2px_rgba(0,0,0,0.45)] dark:hover:bg-white/[0.15]'
              }`}
            >
              Hanya pita aktif ({selectedBand.shortLabel})
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !showHistorical;
                setShowHistorical(next);
                if (!next) {
                  const current = operatorMap.get(selectedOperatorId);
                  if (current?.provenance.status === 'HISTORICAL') {
                    setSelectedOperatorId('all');
                  }
                }
              }}
              aria-pressed={showHistorical}
              className={`min-h-[44px] rounded-xl px-3 py-1.5 text-xs font-medium backdrop-blur-md transition-[background-color,box-shadow,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[36px] ${
                showHistorical
                  ? 'bg-violet-500/[0.14] text-[#5b21b6] shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_3px_12px_-3px_rgba(124,58,237,0.34)] dark:bg-violet-400/[0.18] dark:text-[#c4b5fd] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(167,139,250,0.42)]'
                  : 'bg-white/66 text-ink-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_6px_-2px_rgba(13,19,32,0.12)] hover:bg-white/90 hover:text-ink dark:bg-white/[0.08] dark:text-[#cbd5e1] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_-2px_rgba(0,0,0,0.45)] dark:hover:bg-white/[0.15] dark:hover:text-white'
              }`}
            >
              Tampilkan Historis Pra-Merger
            </button>
          </div>

          <div className="flex items-center gap-3">
            <p aria-live="polite" className="rf-num text-xs text-ink-muted">
              <span className="font-semibold text-ink">
                {filteredHoldings.length}
              </span>{' '}
              catatan
            </p>
            {hasFilter && (
              <Button variant="ghost" size="sm" onClick={handleResetFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Legal Entity & Merger Lineage List */}
      <section
        aria-labelledby="operator-entities-heading"
        className="surface-card overflow-hidden rounded-2xl"
      >
        <div className="border-b border-border px-4 py-3 sm:px-5">
          <h3
            id="operator-entities-heading"
            className="text-sm font-semibold text-ink"
          >
            Entitas Hukum Pemegang Izin &amp; Riwayat Konsolidasi
          </h3>
        </div>

        <ul className="divide-y divide-border">
          {visibleOperators.map((op) => (
            <li key={op.id} className="space-y-1.5 px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {op.brandName}
                  </p>
                  <p className="text-xs text-ink-muted">
                    Entitas hukum:{' '}
                    <span className="font-medium text-ink">
                      {op.legalEntityName}
                    </span>
                    {op.parentGroup ? ` · ${op.parentGroup}` : ''}
                  </p>
                </div>
                <VerificationBadge
                  status={op.provenance.status}
                  title={op.provenance.documentTitle}
                />
              </div>

              {op.formerNames && op.formerNames.length > 0 && (
                <p className="text-xs text-ink-muted">
                  Riwayat entitas:{' '}
                  <span className="text-ink">{op.formerNames.join(', ')}</span>
                </p>
              )}

              {op.notes && (
                <p className="text-xs leading-relaxed text-ink-muted">
                  {op.notes}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* Holdings Matrix Table */}
      <section
        aria-labelledby="operator-holdings-heading"
        className="surface-card overflow-hidden rounded-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
          <h3
            id="operator-holdings-heading"
            className="text-sm font-semibold text-ink"
          >
            Matriks Kepemilikan Pita Spektrum
          </h3>
        </div>

        {filteredHoldings.length === 0 ? (
          <div role="status" className="space-y-3 px-5 py-8 text-center">
            <p className="text-sm font-medium text-ink">
              Tidak ada catatan kepemilikan operator untuk filter saat ini.
            </p>
            <p className="text-xs text-ink-muted">
              {onlyActiveBand
                ? `Pita ${selectedBand.name} (${formatFrequency(selectedBand.minMHz)} - ${formatFrequency(selectedBand.maxMHz)}) tidak tercatat dalam holding seluler yang sedang ditampilkan.`
                : 'Ubah filter operator atau aktifkan riwayat historis.'}
            </p>
            <Button variant="secondary" size="sm" onClick={handleResetFilters}>
              Tampilkan Semua Pita
            </Button>
          </div>
        ) : (
          <>
            <p className="border-b border-border bg-surface-subtle px-4 py-2 text-[11px] text-ink-muted md:hidden">
              Geser tabel ke samping untuk melihat seluruh kolom kepemilikan.
            </p>
            <div
              role="region"
              aria-label="Tabel kepemilikan spektrum operator Indonesia"
              tabIndex={0}
              className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
            >
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-strong bg-surface-subtle text-[11px] font-semibold text-ink-muted">
                  <th scope="col" className="px-4 py-2.5 sm:px-5">
                    Operator &amp; Entitas
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Pita Frekuensi
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Lebar Blok (SK)
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Teknologi
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Izin / Status
                  </th>
                  <th scope="col" className="px-4 py-2.5 sm:px-5">
                    Verifikasi &amp; Sumber
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredHoldings.map((holding) => {
                  const op = operatorMap.get(holding.operatorId);
                  const band = bandMap.get(holding.bandId);
                  if (!op || !band) {
                    return null;
                  }
                  const statusMeta = HOLDING_STATUS_META[holding.status];
                  const isActiveBand = holding.bandId === selectedBand.id;
                  return (
                    <tr
                      key={holding.id}
                      className={
                        isActiveBand
                          ? 'bg-accent-soft/45'
                          : 'bg-transparent hover:bg-surface-subtle'
                      }
                    >
                      <td className="px-4 py-3 align-top sm:px-5">
                        <p className="font-semibold text-ink">{op.brandName}</p>
                        <p className="text-[11px] text-ink-muted">
                          {op.legalEntityName}
                        </p>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <button
                          type="button"
                          onClick={() => onSelectBand(band)}
                          aria-label={`Pilih pita ${band.name} sebagai pita referensi aktif`}
                          className="text-left transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                          <span className="block font-semibold text-ink hover:text-accent">
                            {band.shortLabel}
                          </span>
                          <span className="rf-num block text-[11px] text-ink-muted">
                            {formatFrequency(band.minMHz)} -{' '}
                            {formatFrequency(band.maxMHz)}
                          </span>
                        </button>
                      </td>
                      <td className="rf-num px-3 py-3 align-top text-ink-muted">
                        {holding.allocatedBandwidthMHz !== null
                          ? `${holding.allocatedBandwidthMHz} MHz`
                          : 'Belum terkonfirmasi'}
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="flex flex-wrap gap-1">
                          {holding.technologies.map((tech) => (
                            <Badge key={tech} variant="neutral" mono>
                              {tech}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="flex flex-col items-start gap-1">
                          <span className="font-medium text-ink">
                            {LICENSE_TYPE_META[holding.licenseType].shortLabel}
                          </span>
                          <Badge variant={statusMeta.variant} dot>
                            {statusMeta.label}
                          </Badge>
                        </div>
                      </td>
                      <td className="max-w-[260px] px-4 py-3 align-top sm:px-5">
                        <VerificationBadge
                          status={holding.provenance.status}
                          title={holding.provenance.documentTitle}
                        />
                        <p className="mt-1 text-[11px] leading-snug text-ink-muted">
                          {holding.provenance.documentTitle}
                        </p>
                        {holding.notes && (
                          <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                            {holding.notes}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
    </div>
  );
}
