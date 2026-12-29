import { useMemo, useState } from 'react';
import { Calculator, Link2, RotateCcw } from 'lucide-react';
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
  formatFrequency,
  generateFsplCurve,
  getBandCenterFrequencyMHz,
} from '../lib/rfMath';
import type { FsplCurvePoint, SpectrumBand } from '../types/spectrum';

export interface RfCalculatorProps {
  selectedBand: SpectrumBand;
}

const DISTANCE_PRESETS_KM = [0.5, 1, 5, 10, 25] as const;
const MAX_DISTANCE_KM = 50;
const MIN_DISTANCE_KM = 0.1;

const fsplFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const wavelengthMeterFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 4,
});

const wavelengthCmFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const distanceFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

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
    <div className="rounded-lg border border-border bg-surface px-3 py-2 shadow-sm">
      <p className="rf-num text-[11px] font-medium text-ink-muted">
        Jarak: {distanceFormatter.format(point.distanceKm)} km
      </p>
      <p className="rf-num mt-0.5 text-xs font-semibold text-ink">
        FSPL: {fsplFormatter.format(point.fsplDb)} dB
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

  const handleManualFreqChange = (value: string) => {
    setManualOverride({ bandId: selectedBand.id, value });
  };

  const handleSyncToBand = () => {
    setManualOverride(null);
  };

  return (
    <section
      aria-labelledby="rf-calculator-heading"
      className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          <h2
            id="rf-calculator-heading"
            className="text-sm font-semibold text-ink"
          >
            Kalkulator RF (λ &amp; FSPL)
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
            isManualMode
              ? 'border-border bg-canvas text-ink-muted'
              : `${catMeta.badgeClass}`
          }`}
        >
          <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            {isManualMode
              ? 'Frekuensi manual'
              : `Sinkron: ${selectedBand.shortLabel}`}
          </span>
        </span>
      </div>

      {/* Controls: Frequency & Distance */}
      <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-border bg-canvas/60 p-3.5 sm:grid-cols-2">
        {/* Frequency control */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="rf-calc-freq-input"
              className="text-xs font-medium text-ink"
            >
              Frekuensi (MHz)
            </label>
            {isManualMode && (
              <button
                type="button"
                onClick={handleSyncToBand}
                aria-label={`Kembalikan frekuensi ke tengah pita ${selectedBand.shortLabel}`}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] font-medium text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular"
              >
                <RotateCcw className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                <span>Ikuti Pita Aktif</span>
              </button>
            )}
          </div>

          <div className="mt-1.5 flex items-center rounded-lg border border-border bg-surface focus-within:border-cat-cellular focus-within:ring-2 focus-within:ring-cat-cellular/20">
            <input
              id="rf-calc-freq-input"
              type="text"
              inputMode="decimal"
              value={rawFreqInput}
              onChange={(event) => handleManualFreqChange(event.target.value)}
              placeholder={String(centerFreqMHz)}
              aria-invalid={!isFreqInputValid}
              aria-describedby={
                isFreqInputValid ? 'rf-calc-freq-help' : 'rf-calc-freq-error'
              }
              className="rf-num w-full min-w-0 bg-transparent px-3 py-1.5 text-sm font-medium text-ink focus:outline-none"
            />
            <span className="rf-num shrink-0 border-l border-border px-2.5 py-1.5 text-xs text-ink-muted">
              MHz
            </span>
          </div>

          <p
            id={isFreqInputValid ? 'rf-calc-freq-help' : 'rf-calc-freq-error'}
            role={isFreqInputValid ? undefined : 'alert'}
            className="mt-1 text-[11px] text-ink-muted"
          >
            {isFreqInputValid ? (
              <>
                Setara{' '}
                <span className="rf-num font-medium text-ink">
                  {formatFrequency(effectiveFreqMHz)}
                </span>{' '}
                {!isManualMode && '(tengah pita aktif)'}
              </>
            ) : (
              <span className="text-cat-aviation">
                Masukkan angka frekuensi lebih dari 0 MHz.
              </span>
            )}
          </p>
        </div>

        {/* Distance slider & quick presets */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="rf-calc-distance-slider"
              className="text-xs font-medium text-ink"
            >
              Jarak Tempuh (km)
            </label>
            <span className="rf-num text-xs font-semibold text-ink">
              {distanceFormatter.format(distanceKm)} km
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
            aria-label="Geser jarak tempuh sinyal antara 0,1 sampai 50 kilometer"
            aria-valuetext={`${distanceFormatter.format(distanceKm)} kilometer`}
            style={{ accentColor: catMeta.hex }}
            className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-full bg-border"
          />

          <div
            role="group"
            aria-label="Preset jarak cepat"
            className="mt-2 flex flex-wrap gap-1.5"
          >
            {DISTANCE_PRESETS_KM.map((preset) => {
              const isActive = Math.abs(distanceKm - preset) < 0.05;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDistanceKm(preset)}
                  aria-pressed={isActive}
                  aria-label={`Atur jarak ${distanceFormatter.format(preset)} kilometer`}
                  className={`rf-num cursor-pointer rounded border px-1.5 py-0.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular ${
                    isActive
                      ? 'border-ink bg-ink font-medium text-surface'
                      : 'border-border bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {distanceFormatter.format(preset)} km
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Result Cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="min-w-0 rounded-lg border border-border bg-canvas/50 p-3.5">
          <p className="text-[11px] font-medium text-ink-muted">
            Panjang Gelombang (λ)
          </p>
          <p className="rf-num mt-1 text-lg font-semibold text-ink sm:text-xl">
            {isFreqInputValid
              ? `${wavelengthMeterFormatter.format(rfResult.wavelengthMeters)} m`
              : '— m'}
          </p>
          <p className="rf-num mt-0.5 text-xs text-ink-muted">
            {isFreqInputValid
              ? `${wavelengthCmFormatter.format(rfResult.wavelengthCm)} cm`
              : 'Menunggu frekuensi valid'}
          </p>
        </div>

        <div className="min-w-0 rounded-lg border border-border bg-canvas/50 p-3.5">
          <p className="text-[11px] font-medium text-ink-muted">
            Free-Space Path Loss (FSPL)
          </p>
          <p className="rf-num mt-1 text-lg font-semibold text-ink sm:text-xl">
            {isFreqInputValid
              ? `${fsplFormatter.format(rfResult.fsplDb)} dB`
              : '— dB'}
          </p>
          <p className="rf-num mt-0.5 text-xs text-ink-muted">
            pada jarak {distanceFormatter.format(distanceKm)} km
          </p>
        </div>
      </div>

      {/* Relative range & formulas */}
      <div className="mt-3 flex flex-col gap-1.5 rounded-lg border border-border bg-canvas/40 px-3.5 py-2.5 text-xs">
        <p className="text-ink">
          <span className="font-medium text-ink-muted">
            Karakteristik Jangkauan:
          </span>{' '}
          <span className="font-medium">{rfResult.relativeRangeLabel}</span>
        </p>
        <p className="rf-num text-[11px] leading-relaxed text-ink-muted">
          λ = c / f · FSPL = 20·log₁₀(d_km) + 20·log₁₀(f_MHz) + 32,44
        </p>
      </div>

      {/* FSPL Curve Chart (Recharts v3) */}
      <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xs font-semibold text-ink">
            Kurva Redaman Ruang Bebas vs. Jarak
          </h3>
          <span className="rf-num text-[11px] text-ink-muted">
            0,1 – 50 km
          </span>
        </div>

        {isFreqInputValid && curveData.length > 0 ? (
          <div className="h-[260px] w-full min-w-0 rounded-lg border border-border bg-surface p-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={curveData}
                margin={{ top: 12, right: 14, left: -8, bottom: 4 }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={catMeta.hex}
                      stopOpacity={0.18}
                    />
                    <stop
                      offset="95%"
                      stopColor={catMeta.hex}
                      stopOpacity={0.01}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="distanceKm"
                  type="number"
                  domain={[0, MAX_DISTANCE_KM]}
                  ticks={[0, 10, 20, 30, 40, 50]}
                  tickFormatter={(value: number) => `${value} km`}
                  stroke="#cbd5e1"
                  tick={{
                    fontSize: 11,
                    fill: '#475569',
                    fontFamily: 'var(--font-mono)',
                  }}
                />

                <YAxis
                  domain={yDomain}
                  tickFormatter={(value: number) => `${value} dB`}
                  stroke="#cbd5e1"
                  width={62}
                  tick={{
                    fontSize: 11,
                    fill: '#475569',
                    fontFamily: 'var(--font-mono)',
                  }}
                />

                <Tooltip content={<FsplChartTooltip />} />

                <ReferenceLine
                  x={distanceKm}
                  stroke={catMeta.hex}
                  strokeDasharray="4 4"
                  strokeOpacity={0.7}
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
                    stroke: '#ffffff',
                    strokeWidth: 2,
                  }}
                />

                <ReferenceDot
                  x={distanceKm}
                  y={activeFsplRounded}
                  r={5}
                  fill={catMeta.hex}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-[260px] w-full items-center justify-center rounded-lg border border-dashed border-border bg-canvas px-4 text-center text-xs text-ink-muted">
            Masukkan frekuensi valid (&gt; 0 MHz) untuk menampilkan kurva FSPL.
          </div>
        )}
      </div>
    </section>
  );
}
