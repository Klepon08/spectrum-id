import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  FileText,
  GitCompareArrows,
  Radio,
} from 'lucide-react';
import {
  LICENSE_TYPE_META,
  SERVICE_CATEGORY_META,
} from '../data/spectrumBands';
import { formatFrequency, getBandCenterFrequencyMHz } from '../lib/rfMath';
import type { DuplexMode, SpectrumBand } from '../types/spectrum';

export interface BandInspectorProps {
  band: SpectrumBand | null | undefined;
  onCompareBand?: (bandId: string) => void;
}

const DUPLEX_MODE_DESCRIPTION: Record<DuplexMode, string> = {
  FDD: 'Uplink dan downlink memakai dua pita terpisah secara bersamaan (Frequency Division Duplex).',
  TDD: 'Uplink dan downlink berbagi rentang frekuensi yang sama secara bergantian waktu (Time Division Duplex).',
  'Simplex / Broadcast':
    'Transmisi satu arah (penyiaran) atau komunikasi suara bergantian pada satu kanal yang sama.',
  Unpaired:
    'Spektrum tidak berpasangan yang dapat memuat kanal campuran, pemakaian bersama, atau satu arah tautan.',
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
        className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5"
      >
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          <h2
            id="band-inspector-heading"
            className="text-sm font-semibold text-ink"
          >
            Panel Detail Teknis
          </h2>
        </div>

        <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border bg-canvas px-4 py-8 text-center">
          <Radio
            className="h-6 w-6 text-ink-muted/60"
            aria-hidden="true"
          />
          <p className="mt-2.5 text-sm font-medium text-ink">
            Belum ada pita terpilih
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Pilih salah satu blok pada peta spektrum untuk melihat rentang
            frekuensi, rincian UL/DL, skema izin, dan konteks regulasi
            Indonesia.
          </p>
        </div>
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
      className="relative min-w-0 overflow-hidden rounded-xl border border-border bg-surface lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto"
    >
      {/* Top category accent bar */}
      <span
        className="block h-1 w-full"
        style={{ backgroundColor: catMeta.hex }}
        aria-hidden="true"
      />

      <div className="p-4 sm:p-5">
        {/* Eyebrow */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            <h2
              id="band-inspector-heading"
              className="text-sm font-semibold text-ink"
            >
              Detail Teknis Pita
            </h2>
          </div>
          <span className="rf-num rounded border border-border bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-muted">
            {band.region}
          </span>
        </div>

        {/* Band heading & badges */}
        <div className="mt-3 border-b border-border pb-3.5">
          <h3 className="text-base leading-snug font-semibold text-ink sm:text-lg">
            {band.name}
          </h3>
          <p className="rf-num mt-0.5 text-xs text-ink-muted">
            {band.shortLabel}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${catMeta.badgeClass}`}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: catMeta.hex }}
                aria-hidden="true"
              />
              {catMeta.label}
            </span>

            <span className="inline-flex items-center rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11px] font-medium text-ink">
              {licMeta.shortLabel}
            </span>

            {band.is5gPriorityIndonesia && (
              <span className="inline-flex items-center rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-surface">
                5G Prioritas Indonesia 2026
              </span>
            )}
          </div>
        </div>

        {/* RF Specification Grid */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="col-span-2 rounded-lg border border-border bg-canvas/70 px-3 py-2.5">
            <p className="text-[11px] font-medium text-ink-muted">
              Rentang Frekuensi Utama
            </p>
            <p className="rf-num mt-0.5 text-sm font-semibold text-ink">
              {formatFrequency(band.minMHz)} – {formatFrequency(band.maxMHz)}
            </p>
          </div>

          <div className="min-w-0 rounded-lg border border-border bg-canvas/70 px-3 py-2">
            <p className="text-[11px] text-ink-muted">Frekuensi Tengah</p>
            <p className="rf-num mt-0.5 text-xs font-semibold text-ink sm:text-sm">
              {formatFrequency(centerFreqMHz)}
            </p>
          </div>

          <div className="min-w-0 rounded-lg border border-border bg-canvas/70 px-3 py-2">
            <p className="text-[11px] text-ink-muted">Lebar Pita</p>
            <p className="rf-num mt-0.5 text-xs font-semibold text-ink sm:text-sm">
              {formatFrequency(band.bandwidthMHz)}
            </p>
            {hasFddSplit && (
              <p className="text-[10px] text-ink-muted">UL + DL aktif</p>
            )}
          </div>

          <div className="min-w-0 rounded-lg border border-border bg-canvas/70 px-3 py-2">
            <p className="text-[11px] text-ink-muted">Status Alokasi</p>
            <p className="mt-0.5 text-xs font-semibold text-ink">
              {band.allocationStatus}
            </p>
          </div>

          <div className="min-w-0 rounded-lg border border-border bg-canvas/70 px-3 py-2">
            <p className="text-[11px] text-ink-muted">Band 3GPP</p>
            <p className="rf-num mt-0.5 text-xs font-semibold text-ink">
              {band.band3gpp ?? '—'}
            </p>
          </div>
        </div>

        {/* Duplexing Breakdown */}
        <div className="mt-3 rounded-lg border border-border bg-canvas/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              Moda Dupleksing
            </p>
            <span className="rf-num rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-ink">
              {band.duplexMode}
            </span>
          </div>

          {hasFddSplit && band.uplink && band.downlink ? (
            <div className="mt-2.5 space-y-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <div className="rounded-md border border-border bg-surface px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-cat-cellular"
                      aria-hidden="true"
                    />
                    <span>Uplink (UL)</span>
                  </div>
                  <p className="rf-num mt-1 text-xs font-semibold text-ink">
                    {formatFrequency(band.uplink.minMHz)} –{' '}
                    {formatFrequency(band.uplink.maxMHz)}
                  </p>
                  <p className="rf-num mt-0.5 text-[10px] text-ink-muted">
                    {formatFrequency(band.uplink.maxMHz - band.uplink.minMHz)}
                  </p>
                </div>

                <div className="rounded-md border border-border bg-surface px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                    <ArrowDownLeft
                      className="h-3.5 w-3.5 text-cat-iot"
                      aria-hidden="true"
                    />
                    <span>Downlink (DL)</span>
                  </div>
                  <p className="rf-num mt-1 text-xs font-semibold text-ink">
                    {formatFrequency(band.downlink.minMHz)} –{' '}
                    {formatFrequency(band.downlink.maxMHz)}
                  </p>
                  <p className="rf-num mt-0.5 text-[10px] text-ink-muted">
                    {formatFrequency(
                      band.downlink.maxMHz - band.downlink.minMHz,
                    )}
                  </p>
                </div>
              </div>

              {duplexGapMHz > 0 && (
                <p className="text-[11px] text-ink-muted">
                  Duplex gap:{' '}
                  <span className="rf-num font-medium text-ink">
                    {formatFrequency(duplexGapMHz)}
                  </span>{' '}
                  (
                  <span className="rf-num">
                    {formatFrequency(band.uplink.maxMHz)} –{' '}
                    {formatFrequency(band.downlink.minMHz)}
                  </span>
                  )
                </p>
              )}
            </div>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              {DUPLEX_MODE_DESCRIPTION[band.duplexMode]}
            </p>
          )}
        </div>

        {/* Typical Uses */}
        <div className="mt-4 border-t border-border pt-3.5">
          <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            Penggunaan Umum
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {band.typicalUses.map((use) => (
              <li
                key={use}
                className="rounded-md border border-border bg-canvas px-2.5 py-1 text-xs leading-snug text-ink"
              >
                {use}
              </li>
            ))}
          </ul>
        </div>

        {/* Indonesian Context */}
        <div className="mt-4 border-t border-border pt-3.5">
          <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            Konteks Indonesia
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            {band.indonesiaContext}
          </p>
        </div>

        {/* Licensing & Regulation Reference */}
        <div className="mt-4 space-y-2 rounded-lg border border-border bg-canvas/70 p-3">
          <div>
            <p className="text-[11px] font-semibold text-ink">
              {licMeta.label}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
              {licMeta.description}
            </p>
          </div>
          <div className="flex items-start gap-1.5 border-t border-border pt-2">
            <BookOpen
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted"
              aria-hidden="true"
            />
            <p className="rf-num text-[11px] leading-snug text-ink-muted">
              {band.regulationRef}
            </p>
          </div>
        </div>

        {/* Primary Action: Send to BandComparator */}
        <button
          type="button"
          onClick={handleCompareClick}
          aria-label={`Bandingkan pita ${band.name} di Pembanding 2 Pita`}
          className={`mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular ${
            isRecentlyCompared
              ? 'border border-cat-iot-border bg-cat-iot-soft text-cat-iot'
              : 'bg-ink text-surface hover:bg-ink/90'
          }`}
        >
          {isRecentlyCompared ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Dipilih untuk Dibandingkan</span>
            </>
          ) : (
            <>
              <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
              <span>Bandingkan Pita Ini</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
