import { RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SERVICE_CATEGORY_META } from '../data/spectrumBands';
import {
  calculateRfParameters,
  formatDistanceKm,
  formatFrequency,
  formatFsplDb,
  formatWavelengthCm,
  formatWavelengthMeters,
  generateFsplCurve,
  getBandCenterFrequencyMHz,
} from '../lib/rfMath';
import type { FsplCurvePoint, SpectrumBand } from '../types/spectrum';
import { Button } from './ui/Button';
import { KpiMetric } from './ui/KpiMetric';

export interface RfCalculatorProps {
  selectedBand: SpectrumBand;
}

const DISTANCE_PRESETS_KM = [0.5, 1, 5, 10, 25] as const;
const MAX_DISTANCE_KM = 50;
const MIN_DISTANCE_KM = 0.1;

interface FsplTooltipPayloadItem {
  payload?: FsplCurvePoint;
}

interface FsplTooltipProps {
  active?: boolean;
  payload?: readonly FsplTooltipPayloadItem[];
}

function FsplChartTooltip({ active, payload }: FsplTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }

  return (
    <div className="surface-elevated rounded-xl px-3 py-2">
      <p className="rf-num text-[11px] font-medium text-ink-muted">
        Jarak: {formatDistanceKm(point.distanceKm)} km
      </p>
      <p className="rf-num mt-0.5 text-xs font-semibold text-ink">
        FSPL: {formatFsplDb(point.fsplDb)} dB
      </p>
    </div>
  );
}

export function RfCalculator({ selectedBand }: RfCalculatorProps) {
  const [manualOverride, setManualOverride] = useState<{
    bandId: string;
    value: string;
  } | null>(null);
  const [distanceKm, setDistanceKm] = useState<number>(1);

  const catMeta = SERVICE_CATEGORY_META[selectedBand.category];
  const centerFreqMHz = getBandCenterFrequencyMHz(selectedBand);
  const isManualMode =
    manualOverride !== null && manualOverride.bandId === selectedBand.id;

  const rawFreqInput = isManualMode
    ? manualOverride.value
    : String(centerFreqMHz);

  const parsedManualFreqMHz = isManualMode
    ? Number(manualOverride.value.trim().replace(',', '.'))
    : centerFreqMHz;

  const isFreqInputValid =
    rawFreqInput.trim().length > 0 &&
    Number.isFinite(parsedManualFreqMHz) &&
    parsedManualFreqMHz > 0;

  const effectiveFreqMHz = isFreqInputValid ? parsedManualFreqMHz : 0;

  const rfResult = useMemo(
    () => calculateRfParameters(effectiveFreqMHz, distanceKm),
    [effectiveFreqMHz, distanceKm],
  );

  const curveData = useMemo(
    () => generateFsplCurve(effectiveFreqMHz, MAX_DISTANCE_KM),
    [effectiveFreqMHz],
  );

  const yDomain: [number, number] = useMemo(() => {
    if (curveData.length === 0) {
      return [0, 120];
    }
    const values = curveData.map((point) => point.fsplDb);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    return [Math.floor((minVal - 4) / 5) * 5, Math.ceil((maxVal + 4) / 5) * 5];
  }, [curveData]);

  const activeFsplRounded = Math.round(rfResult.fsplDb * 100) / 100;
  const gradientId = `fspl-area-${selectedBand.category}`;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-0">
      <div className="min-w-0 space-y-5 lg:col-span-5 lg:border-r lg:border-border lg:pr-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="text-ink-muted">
            Sumber:{' '}
            {isManualMode ? (
              <span className="font-medium text-ink">Input manual</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: catMeta.hex }}
                  aria-hidden="true"
                />
                {selectedBand.shortLabel} (frekuensi tengah)
              </span>
            )}
          </p>

          {isManualMode && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setManualOverride(null)}
              aria-label={`Kembalikan frekuensi ke tengah pita ${selectedBand.shortLabel}`}
            >
              <RotateCcw className="h-3 w-3 text-ink-muted" aria-hidden="true" />
              <span>Ikuti Pita Aktif</span>
            </Button>
          )}
        </div>

        <div className="min-w-0">
          <label
            htmlFor="rf-calc-freq-input"
            className="text-xs font-semibold text-ink"
          >
            Frekuensi Kerja (MHz)
          </label>
          <div className="mt-1.5 flex min-h-[44px] items-center rounded-xl border border-border-control bg-surface-subtle transition-colors focus-within:border-accent focus-within:bg-surface focus-within:outline-2 focus-within:outline-offset-0 focus-within:outline-accent">
            <input
              id="rf-calc-freq-input"
              type="text"
              inputMode="decimal"
              value={rawFreqInput}
              onChange={(event) =>
                setManualOverride({
                  bandId: selectedBand.id,
                  value: event.target.value,
                })
              }
              placeholder={String(centerFreqMHz)}
              aria-invalid={!isFreqInputValid}
              aria-describedby={
                isFreqInputValid ? 'rf-calc-freq-help' : 'rf-calc-freq-error'
              }
              className="rf-num w-full min-w-0 bg-transparent px-3 py-2 text-base font-medium text-ink focus:outline-none sm:text-sm"
            />
            <span className="rf-num shrink-0 border-l border-border px-3 py-2 text-xs text-ink-muted">
              MHz
            </span>
          </div>
          <p
            id={isFreqInputValid ? 'rf-calc-freq-help' : 'rf-calc-freq-error'}
            role={isFreqInputValid ? undefined : 'alert'}
            className="mt-1.5 text-xs text-ink-muted"
          >
            {isFreqInputValid ? (
              <>
                Setara{' '}
                <span className="rf-num font-medium text-ink">
                  {formatFrequency(effectiveFreqMHz)}
                </span>
              </>
            ) : (
              <span className="font-medium text-status-danger-ink">
                Masukkan angka frekuensi lebih dari 0 MHz.
              </span>
            )}
          </p>
        </div>

        <div className="min-w-0 border-t border-border pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="rf-calc-distance-slider"
              className="text-xs font-semibold text-ink"
            >
              Jarak Propagasi
            </label>
            <span className="rf-num text-sm font-semibold text-ink">
              {formatDistanceKm(distanceKm)} km
            </span>
          </div>

          <input
            id="rf-calc-distance-slider"
            type="range"
            min={MIN_DISTANCE_KM}
            max={MAX_DISTANCE_KM}
            step={0.1}
            value={distanceKm}
            onChange={(event) => setDistanceKm(Number(event.target.value))}
            aria-label="Geser jarak propagasi sinyal antara 0,1 sampai 50 kilometer"
            aria-valuetext={`${formatDistanceKm(distanceKm)} kilometer`}
            style={{ accentColor: 'var(--color-accent)' }}
            className="my-1 min-h-[44px] w-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:my-2 sm:min-h-[28px]"
          />

          <div
            role="group"
            aria-label="Preset jarak cepat"
            className="flex flex-wrap gap-1.5"
          >
            {DISTANCE_PRESETS_KM.map((preset) => {
              const isActive = Math.abs(distanceKm - preset) < 0.05;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDistanceKm(preset)}
                  aria-pressed={isActive}
                  aria-label={`Atur jarak ${formatDistanceKm(preset)} kilometer`}
                  className={`rf-num min-h-[44px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[32px] sm:px-2.5 ${
                    isActive
                      ? 'border-accent-fill bg-accent-fill text-white'
                      : 'border-border bg-surface-subtle text-ink hover:border-border-control hover:bg-canvas'
                  }`}
                >
                  {formatDistanceKm(preset)} km
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-y border-border py-4 sm:grid-cols-2">
          <KpiMetric
            variant="plain"
            label="Panjang Gelombang (λ)"
            value={
              isFreqInputValid
                ? formatWavelengthMeters(rfResult.wavelengthMeters)
                : 'N/A'
            }
            unit={isFreqInputValid ? 'm' : undefined}
            sublabel={
              isFreqInputValid
                ? `${formatWavelengthCm(rfResult.wavelengthCm)} cm`
                : 'Masukkan frekuensi valid'
            }
          />
          <KpiMetric
            variant="plain"
            label="Redaman Ruang Bebas (FSPL)"
            value={isFreqInputValid ? formatFsplDb(rfResult.fsplDb) : 'N/A'}
            unit={isFreqInputValid ? 'dB' : undefined}
            tone={isFreqInputValid ? 'accent' : 'default'}
            sublabel={rfResult.relativeRangeLabel}
          />
        </div>

        <p className="rf-num text-[11px] leading-relaxed text-ink-muted">
          λ = c / f (c = 299.792.458 m/s) · FSPL = 20·log₁₀(d_km) +
          20·log₁₀(f_MHz) + 32,44
        </p>
      </div>

      <div className="min-w-0 lg:col-span-7 lg:pl-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">
            Berapa dB redaman ruang bebas terhadap jarak?
          </h3>
          <span className="rf-num text-xs text-ink-muted">0,1 - 50 km</span>
        </div>

        {isFreqInputValid && curveData.length > 0 ? (
          <div className="h-[320px] w-full min-w-0 border-y border-border bg-surface py-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={curveData}
                margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={catMeta.hex}
                      stopOpacity={0.14}
                    />
                    <stop
                      offset="95%"
                      stopColor={catMeta.hex}
                      stopOpacity={0.01}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="var(--color-chart-grid)"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="distanceKm"
                  type="number"
                  domain={[0, MAX_DISTANCE_KM]}
                  ticks={[0, 10, 20, 30, 40, 50]}
                  minTickGap={18}
                  tickMargin={8}
                  tickFormatter={(value: number) => `${value} km`}
                  stroke="var(--color-chart-axis)"
                  tick={{
                    fontSize: 11,
                    fill: 'var(--color-chart-tick)',
                    fontFamily: 'var(--font-mono)',
                  }}
                />

                <YAxis
                  domain={yDomain}
                  tickFormatter={(value: number) => `${value} dB`}
                  stroke="var(--color-chart-axis)"
                  width={58}
                  tickMargin={6}
                  tick={{
                    fontSize: 11,
                    fill: 'var(--color-chart-tick)',
                    fontFamily: 'var(--font-mono)',
                  }}
                />

                <Tooltip content={<FsplChartTooltip />} />

                <ReferenceLine
                  x={distanceKm}
                  stroke={catMeta.hex}
                  strokeDasharray="4 4"
                  strokeOpacity={0.8}
                />

                <Area
                  type="monotone"
                  dataKey="fsplDb"
                  stroke={catMeta.hex}
                  strokeWidth={2}
                  fill={`url(#${gradientId})`}
                  isAnimationActive={false}
                  activeDot={{
                    r: 4,
                    fill: catMeta.hex,
                    stroke: 'var(--color-surface)',
                    strokeWidth: 2,
                  }}
                />

                <ReferenceDot
                  x={distanceKm}
                  y={activeFsplRounded}
                  r={5}
                  fill={catMeta.hex}
                  stroke="var(--color-surface)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-[320px] w-full items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface-subtle px-4 text-center text-xs text-ink-muted">
            Masukkan frekuensi valid (lebih dari 0 MHz) untuk menampilkan kurva
            FSPL.
          </div>
        )}
      </div>
    </div>
  );
}
