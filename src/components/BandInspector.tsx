import { ArrowLeftRight, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  LICENSE_TYPE_META,
  SERVICE_CATEGORY_META,
} from '../data/spectrumBands';
import { formatFrequency, getBandCenterFrequencyMHz } from '../lib/rfMath';
import type { DuplexMode, SpectrumBand } from '../types/spectrum';
import { Badge, VerificationBadge } from './ui/Badge';
import { Button } from './ui/Button';

export interface BandInspectorProps {
  band: SpectrumBand | null | undefined;
  onCompareBand?: (bandId: string) => void;
}

const DUPLEX_MODE_DESCRIPTION: Record<DuplexMode, string> = {
  FDD: 'Uplink dan downlink memakai dua sub-pita terpisah secara bersamaan.',
  TDD: 'Uplink dan downlink berbagi rentang frekuensi yang sama secara bergantian waktu.',
  'Simplex / Broadcast':
    'Transmisi satu arah (penyiaran) atau komunikasi suara bergantian pada satu kanal.',
  Unpaired:
    'Spektrum tidak berpasangan yang memuat kanal campuran atau satu arah tautan.',
};

export function BandInspector({ band, onCompareBand }: BandInspectorProps) {
  const [confirmedBandId, setConfirmedBandId] = useState<string | null>(null);

  useEffect(() => {
    if (confirmedBandId === null) {
      return;
    }
    const timer = window.setTimeout(() => {
      setConfirmedBandId(null);
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [confirmedBandId]);

  if (!band) {
    return (
      <aside
        aria-labelledby="band-inspector-heading"
        className="surface-card flex h-full min-w-0 flex-col rounded-2xl p-5 sm:p-6"
      >
        <h2
          id="band-inspector-heading"
          className="text-sm font-semibold text-ink"
        >
          Inspektur Pita
        </h2>
        <p className="mt-3 text-xs leading-relaxed text-ink-muted">
          Pilih salah satu pita pada Spectrum Analyzer atau daftar pita untuk
          melihat spesifikasi teknis dan konteks regulasi Indonesia.
        </p>
      </aside>
    );
  }

  const catMeta = SERVICE_CATEGORY_META[band.category];
  const licMeta = LICENSE_TYPE_META[band.licenseType];
  const centerFreqMHz = getBandCenterFrequencyMHz(band);
  const hasFddSplit =
    band.duplexMode === 'FDD' &&
    band.uplink !== undefined &&
    band.downlink !== undefined;
  const duplexGapMHz =
    hasFddSplit && band.uplink && band.downlink
      ? band.downlink.minMHz - band.uplink.maxMHz
      : 0;
  const isRecentlyCompared = confirmedBandId === band.id;

  const handleCompareClick = () => {
    setConfirmedBandId(band.id);
    onCompareBand?.(band.id);
  };

  return (
    <aside
      aria-labelledby="band-inspector-heading"
      className="surface-card flex h-full min-w-0 flex-col overflow-hidden rounded-2xl"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={band.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="flex h-full flex-col p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <h2
              id="band-inspector-heading"
              className="text-[13px] leading-snug font-semibold text-ink"
            >
              Inspektur Pita: {band.shortLabel}
              {band.band3gpp ? ` (${band.band3gpp})` : ''}
            </h2>
            {band.is5gPriorityIndonesia && (
              <Badge variant="accent">Prioritas 5G</Badge>
            )}
          </div>

          <div className="mt-2.5 pb-4">
            <p className="rf-num text-[26px] leading-tight font-semibold tracking-tight text-ink xl:text-[28px]">
              {formatFrequency(band.minMHz)} - {formatFrequency(band.maxMHz)}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Lebar Pita: {formatFrequency(band.bandwidthMHz)} ·{' '}
              {band.duplexMode}
            </p>
          </div>

          <dl className="divide-y divide-border border-t border-border text-xs">
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Status Alokasi</dt>
              <dd className="text-right font-semibold text-ink">
                {band.allocationStatus}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Kategori Dinas</dt>
              <dd className="inline-flex items-center justify-end gap-1.5 text-right font-semibold text-ink">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: catMeta.hex }}
                  aria-hidden="true"
                />
                <span>{catMeta.shortLabel}</span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Frekuensi Tengah</dt>
              <dd className="rf-num text-right font-semibold text-ink">
                {formatFrequency(centerFreqMHz)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Skema Izin</dt>
              <dd className="text-right font-semibold text-ink">
                {licMeta.shortLabel}
              </dd>
            </div>
            {hasFddSplit && band.uplink && band.downlink && (
              <>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-ink-muted">Uplink / Downlink</dt>
                  <dd className="rf-num text-right font-medium text-ink">
                    {formatFrequency(band.uplink.minMHz)}-
                    {formatFrequency(band.uplink.maxMHz)} /{' '}
                    {formatFrequency(band.downlink.minMHz)}-
                    {formatFrequency(band.downlink.maxMHz)}
                  </dd>
                </div>
                {duplexGapMHz > 0 && (
                  <div className="flex items-baseline justify-between gap-4 py-2.5">
                    <dt className="text-ink-muted">Duplex Gap</dt>
                    <dd className="rf-num text-right font-medium text-ink">
                      {formatFrequency(duplexGapMHz)}
                    </dd>
                  </div>
                )}
              </>
            )}
            {band.eirpLimit && (
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">Batas EIRP Regulasi</dt>
                <dd className="rf-num text-right font-semibold text-ink">
                  &lt;= {band.eirpLimit.maxEirpDbm} dBm
                  {band.eirpLimit.indoorOnly ? ' (Indoor)' : ''}
                </dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Regulasi</dt>
              <dd className="text-right font-semibold text-ink">
                TASFRI 2026 (Komdigi)
              </dd>
            </div>
            {band.provenance && (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">Status Verifikasi</dt>
                <dd className="text-right">
                  <VerificationBadge
                    status={band.provenance.status}
                    title={band.provenance.documentTitle}
                  />
                </dd>
              </div>
            )}
          </dl>

          {band.eirpLimit && (
            <p className="mt-2.5 text-[11px] leading-relaxed text-ink-muted">
              <span className="font-semibold text-ink">Catatan EIRP:</span>{' '}
              {band.eirpLimit.notes}
            </p>
          )}

          {band.provenance && (
            <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
              <span className="font-semibold text-ink">Sumber:</span>{' '}
              {band.provenance.documentTitle} ({band.provenance.sourceOrg}).
            </p>
          )}

          {!hasFddSplit && (
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              {DUPLEX_MODE_DESCRIPTION[band.duplexMode]}
            </p>
          )}

          <div className="mt-auto pt-5">
            <Button
              variant={isRecentlyCompared ? 'secondary' : 'primary'}
              fullWidth
              onClick={handleCompareClick}
              aria-label={`Bandingkan pita ${band.name} di workspace Pembanding`}
            >
              {isRecentlyCompared ? (
                <>
                  <Check
                    className="h-4 w-4 text-status-success-ink"
                    aria-hidden="true"
                  />
                  <span>Dibuka di Pembanding</span>
                </>
              ) : (
                <>
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                  <span>Bandingkan Pita Ini</span>
                </>
              )}
            </Button>
          </div>
        </motion.div>
      </AnimatePresence>
    </aside>
  );
}
