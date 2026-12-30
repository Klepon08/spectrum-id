import { ArrowLeftRight } from 'lucide-react';
import { useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LICENSE_TYPE_META } from '../data/spectrumBands';
import {
  calculateFsplDb,
  calculateWavelengthMeters,
  formatDistanceKm,
  formatFrequency,
  formatFsplDb,
  formatWavelengthCm,
  formatWavelengthMeters,
  generateFsplCurve,
  getBandCenterFrequencyMHz,
} from '../lib/rfMath';
import type { SpectrumBand } from '../types/spectrum';
import { Button } from './ui/Button';
import { KpiMetric } from './ui/KpiMetric';

export interface BandComparatorProps {
  bands: readonly SpectrumBand[];
  bandAId: string;
  bandBId: string;
  onBandAChange: (bandId: string) => void;
  onBandBChange: (bandId: string) => void;
  onSwapBands: () => void;
}

const COLOR_BAND_A = 'var(--color-accent)';
const COLOR_BAND_B = 'var(--color-series-b)';
const MAX_DISTANCE_KM = 50;

const COMPARE_PRESETS = [
  { label: 'n28 vs n41', bandAId: 'cell-n28-700', bandBId: 'cell-n41-2600' },
  {
    label: 'Wi-Fi 2,4 vs 5,8 GHz',
    bandAId: 'wifi-2g4',
    bandBId: 'wifi-5g-5800',
  },
  {
    label: 'n28 vs n258',
    bandAId: 'cell-n28-700',
    bandBId: 'cell-n258-26ghz',
  },
] as const;

const ratioFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

interface ComparisonCurvePoint {
  distanceKm: number;
  fsplA: number;
  fsplB: number;
  deltaDb: number;
}

interface CompareTooltipPayloadItem {
  payload?: ComparisonCurvePoint;
}

interface CompareTooltipProps {
  active?: boolean;
  payload?: readonly CompareTooltipPayloadItem[];
  labelA: string;
  labelB: string;
}

function CompareChartTooltip({
  active,
  payload,
  labelA,
  labelB,
}: CompareTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }

  return (
    <div className="surface-elevated rounded-xl px-3 py-2 text-xs">
      <p className="rf-num font-medium text-ink-muted">
        Jarak: {formatDistanceKm(point.distanceKm)} km
      </p>
      <div className="mt-1 space-y-0.5">
        <p className="rf-num flex items-center justify-between gap-4 text-ink">
          <span className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: COLOR_BAND_A }}
              aria-hidden="true"
            />
            <span className="font-sans text-[11px] text-ink-muted">
              {labelA}
            </span>
          </span>
          <span className="font-semibold">{formatFsplDb(point.fsplA)} dB</span>
        </p>
        <p className="rf-num flex items-center justify-between gap-4 text-ink">
          <span className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: COLOR_BAND_B }}
              aria-hidden="true"
            />
            <span className="font-sans text-[11px] text-ink-muted">
              {labelB}
            </span>
          </span>
          <span className="font-semibold">{formatFsplDb(point.fsplB)} dB</span>
        </p>
      </div>
      <p className="rf-num mt-1 border-t border-border pt-1 text-[11px] text-ink-muted">
        Selisih (ΔFSPL):{' '}
        <span className="font-semibold text-ink">
          {formatFsplDb(point.deltaDb)} dB
        </span>
      </p>
    </div>
  );
}

export function BandComparator({
  bands,
  bandAId,
  bandBId,
  onBandAChange,
  onBandBChange,
  onSwapBands,
}: BandComparatorProps) {
  const bandA = bands.find((band) => band.id === bandAId) ?? bands[0];
  const bandB = bands.find((band) => band.id === bandBId) ?? bands[1] ?? bands[0];

  const centerA = getBandCenterFrequencyMHz(bandA);
  const centerB = getBandCenterFrequencyMHz(bandB);
  const wavelengthA = calculateWavelengthMeters(centerA);
  const wavelengthB = calculateWavelengthMeters(centerB);
  const fsplA1km = calculateFsplDb(centerA, 1);
  const fsplB1km = calculateFsplDb(centerB, 1);
  const fsplA5km = calculateFsplDb(centerA, 5);
  const fsplB5km = calculateFsplDb(centerB, 5);

  const deltaFsplDb = Math.abs(fsplB1km - fsplA1km);
  const isSameBand = bandA.id === bandB.id;
  const isEqualLoss = deltaFsplDb < 0.01;
  const lowerLossBand = fsplA1km <= fsplB1km ? bandA : bandB;
  const higherLossBand = fsplA1km <= fsplB1km ? bandB : bandA;
  const freeSpaceRangeFactor = 10 ** (deltaFsplDb / 20);

  const widerBand = bandA.bandwidthMHz >= bandB.bandwidthMHz ? bandA : bandB;
  const narrowerBand = bandA.bandwidthMHz >= bandB.bandwidthMHz ? bandB : bandA;
  const bandwidthRatio =
    narrowerBand.bandwidthMHz > 0
      ? widerBand.bandwidthMHz / narrowerBand.bandwidthMHz
      : 1;
  const isEqualBandwidth =
    Math.abs(bandA.bandwidthMHz - bandB.bandwidthMHz) < 0.01;

  const chartData: ComparisonCurvePoint[] = useMemo(() => {
    const curveA = generateFsplCurve(centerA, MAX_DISTANCE_KM);
    const curveB = generateFsplCurve(centerB, MAX_DISTANCE_KM);
    const count = Math.min(curveA.length, curveB.length);
    const merged: ComparisonCurvePoint[] = [];

    for (let i = 0; i < count; i += 1) {
      const pointA = curveA[i];
      const pointB = curveB[i];
      merged.push({
        distanceKm: pointA.distanceKm,
        fsplA: pointA.fsplDb,
        fsplB: pointB.fsplDb,
        deltaDb:
          Math.round(Math.abs(pointB.fsplDb - pointA.fsplDb) * 100) / 100,
      });
    }

    return merged;
  }, [centerA, centerB]);

  const yDomain: [number, number] = useMemo(() => {
    if (chartData.length === 0) {
      return [0, 140];
    }
    const allValues = chartData.flatMap((point) => [point.fsplA, point.fsplB]);
    const minVal = Math.min(...allValues);
    const maxVal = Math.max(...allValues);
    return [Math.floor((minVal - 4) / 5) * 5, Math.ceil((maxVal + 4) / 5) * 5];
  }, [chartData]);

  return (
    <div className="space-y-6">
      <div className="space-y-4 border-b border-border pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-muted">Preset:</span>
          {COMPARE_PRESETS.map((preset) => {
            const isActive =
              bandA.id === preset.bandAId && bandB.id === preset.bandBId;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  onBandAChange(preset.bandAId);
                  onBandBChange(preset.bandBId);
                }}
                aria-pressed={isActive}
                aria-label={`Bandingkan preset ${preset.label}`}
                className={`rf-num min-h-[44px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[32px] sm:px-2.5 ${
                  isActive
                    ? 'border-accent-fill bg-accent-fill text-white'
                    : 'border-border bg-surface-subtle text-ink hover:border-border-control hover:bg-canvas'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end">
          <div className="min-w-0">
            <label
              htmlFor="compare-band-a-select"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: COLOR_BAND_A }}
                aria-hidden="true"
              />
              <span>Pita A</span>
            </label>
            <select
              id="compare-band-a-select"
              value={bandA.id}
              onChange={(event) => onBandAChange(event.target.value)}
              aria-label="Pilih Pita A untuk dibandingkan"
              className="surface-control min-h-[44px] w-full min-w-0 rounded-xl px-3 py-2 text-base font-medium text-ink transition-colors focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:text-sm"
            >
              {bands.map((band) => (
                <option key={band.id} value={band.id}>
                  {band.shortLabel} ({formatFrequency(band.minMHz)} -{' '}
                  {formatFrequency(band.maxMHz)})
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="secondary"
            size="md"
            onClick={onSwapBands}
            aria-label="Tukar posisi Pita A dan Pita B"
            title="Tukar Pita A dan Pita B"
            className="w-full sm:w-auto"
          >
            <ArrowLeftRight
              className="h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <span className="sm:sr-only">Tukar Pita</span>
          </Button>

          <div className="min-w-0">
            <label
              htmlFor="compare-band-b-select"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: COLOR_BAND_B }}
                aria-hidden="true"
              />
              <span>Pita B</span>
            </label>
            <select
              id="compare-band-b-select"
              value={bandB.id}
              onChange={(event) => onBandBChange(event.target.value)}
              aria-label="Pilih Pita B untuk dibandingkan"
              className="surface-control min-h-[44px] w-full min-w-0 rounded-xl px-3 py-2 text-base font-medium text-ink transition-colors focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:text-sm"
            >
              {bands.map((band) => (
                <option key={band.id} value={band.id}>
                  {band.shortLabel} ({formatFrequency(band.minMHz)} -{' '}
                  {formatFrequency(band.maxMHz)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-3">
          <KpiMetric
            variant="plain"
            label="Selisih Redaman (ΔFSPL)"
            value={isSameBand || isEqualLoss ? '0,00' : formatFsplDb(deltaFsplDb)}
            unit="dB"
            tone={isSameBand || isEqualLoss ? 'default' : 'accent'}
            sublabel={
              isSameBand || isEqualLoss
                ? 'Frekuensi tengah setara'
                : `${lowerLossBand.shortLabel} lebih rendah`
            }
          />
          <KpiMetric
            variant="plain"
            label="Rasio Jangkauan Ideal"
            value={
              isSameBand || isEqualLoss
                ? '1,0'
                : ratioFormatter.format(freeSpaceRangeFactor)
            }
            unit="×"
            sublabel="Pada redaman ruang bebas sama"
          />
          <KpiMetric
            variant="plain"
            label="Rasio Lebar Pita"
            value={isEqualBandwidth ? '1,0' : ratioFormatter.format(bandwidthRatio)}
            unit="×"
            sublabel={
              isEqualBandwidth
                ? `Keduanya ${formatFrequency(bandA.bandwidthMHz)}`
                : `${widerBand.shortLabel} lebih lebar`
            }
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:gap-0">
        <div className="min-w-0 space-y-4 xl:col-span-6 xl:border-r xl:border-border xl:pr-6">
          <p className="text-[11px] text-ink-muted sm:hidden">
            Geser horizontal untuk melihat seluruh kolom perbandingan.
          </p>
          <div
            role="region"
            aria-label="Tabel perbandingan 2 pita"
            tabIndex={0}
            className="overflow-x-auto border-b border-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <table className="w-full min-w-[400px] border-collapse text-left text-xs">
              <caption className="sr-only">
                Perbandingan spesifikasi RF antara {bandA.name} dan {bandB.name}
              </caption>
              <thead>
                <tr className="border-b border-border-strong">
                  <th
                    scope="col"
                    className="py-2.5 pr-3 font-semibold text-ink-muted"
                  >
                    Parameter
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-semibold text-ink">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: COLOR_BAND_A }}
                        aria-hidden="true"
                      />
                      <span>{bandA.shortLabel}</span>
                    </span>
                  </th>
                  <th scope="col" className="py-2.5 pl-3 font-semibold text-ink">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: COLOR_BAND_B }}
                        aria-hidden="true"
                      />
                      <span>{bandB.shortLabel}</span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <th
                    scope="row"
                    className="py-2.5 pr-3 font-normal text-ink-muted"
                  >
                    Rentang Frekuensi
                  </th>
                  <td className="rf-num px-3 py-2.5 text-ink">
                    {formatFrequency(bandA.minMHz)} -{' '}
                    {formatFrequency(bandA.maxMHz)}
                  </td>
                  <td className="rf-num py-2.5 pl-3 text-ink">
                    {formatFrequency(bandB.minMHz)} -{' '}
                    {formatFrequency(bandB.maxMHz)}
                  </td>
                </tr>
                <tr>
                  <th
                    scope="row"
                    className="py-2.5 pr-3 font-normal text-ink-muted"
                  >
                    Frekuensi Tengah
                  </th>
                  <td className="rf-num px-3 py-2.5 font-medium text-ink">
                    {formatFrequency(centerA)}
                  </td>
                  <td className="rf-num py-2.5 pl-3 font-medium text-ink">
                    {formatFrequency(centerB)}
                  </td>
                </tr>
                <tr>
                  <th
                    scope="row"
                    className="py-2.5 pr-3 font-normal text-ink-muted"
                  >
                    Lebar Pita
                  </th>
                  <td className="rf-num px-3 py-2.5 font-medium text-ink">
                    {formatFrequency(bandA.bandwidthMHz)}
                  </td>
                  <td className="rf-num py-2.5 pl-3 font-medium text-ink">
                    {formatFrequency(bandB.bandwidthMHz)}
                  </td>
                </tr>
                <tr>
                  <th
                    scope="row"
                    className="py-2.5 pr-3 font-normal text-ink-muted"
                  >
                    Moda / Izin
                  </th>
                  <td className="px-3 py-2.5 text-ink">
                    {bandA.duplexMode === 'Simplex / Broadcast'
                      ? 'Broadcast'
                      : bandA.duplexMode}{' '}
                    · {LICENSE_TYPE_META[bandA.licenseType].shortLabel}
                  </td>
                  <td className="py-2.5 pl-3 text-ink">
                    {bandB.duplexMode === 'Simplex / Broadcast'
                      ? 'Broadcast'
                      : bandB.duplexMode}{' '}
                    · {LICENSE_TYPE_META[bandB.licenseType].shortLabel}
                  </td>
                </tr>
                <tr>
                  <th
                    scope="row"
                    className="py-2.5 pr-3 font-normal text-ink-muted"
                  >
                    Panjang Gelombang (λ)
                  </th>
                  <td className="rf-num px-3 py-2.5 text-ink">
                    {formatWavelengthMeters(wavelengthA)} m{' '}
                    <span className="text-[11px] text-ink-muted">
                      ({formatWavelengthCm(wavelengthA * 100)} cm)
                    </span>
                  </td>
                  <td className="rf-num py-2.5 pl-3 text-ink">
                    {formatWavelengthMeters(wavelengthB)} m{' '}
                    <span className="text-[11px] text-ink-muted">
                      ({formatWavelengthCm(wavelengthB * 100)} cm)
                    </span>
                  </td>
                </tr>
                <tr>
                  <th
                    scope="row"
                    className="py-2.5 pr-3 font-normal text-ink-muted"
                  >
                    FSPL (1 km)
                  </th>
                  <td className="rf-num px-3 py-2.5 font-semibold text-ink">
                    {formatFsplDb(fsplA1km)} dB
                  </td>
                  <td className="rf-num py-2.5 pl-3 font-semibold text-ink">
                    {formatFsplDb(fsplB1km)} dB
                  </td>
                </tr>
                <tr>
                  <th
                    scope="row"
                    className="py-2.5 pr-3 font-normal text-ink-muted"
                  >
                    FSPL (5 km)
                  </th>
                  <td className="rf-num px-3 py-2.5 font-semibold text-ink">
                    {formatFsplDb(fsplA5km)} dB
                  </td>
                  <td className="rf-num py-2.5 pl-3 font-semibold text-ink">
                    {formatFsplDb(fsplB5km)} dB
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="space-y-1.5 text-xs leading-relaxed text-ink-muted">
            <h3 className="text-xs font-semibold text-ink">
              Trade-off Cakupan vs. Kapasitas
            </h3>
            {isSameBand ? (
              <p>
                Pita A dan Pita B menunjuk ke pita yang sama (
                <span className="font-medium text-ink">{bandA.shortLabel}</span>
                ). Pilih pita kedua yang berbeda atau gunakan preset di atas.
              </p>
            ) : (
              <p>
                {isEqualLoss ? (
                  <>Kedua pita memiliki propagasi ruang bebas yang setara.</>
                ) : (
                  <>
                    <span className="font-medium text-ink">
                      {lowerLossBand.shortLabel}
                    </span>{' '}
                    unggul dalam cakupan dan penetrasi bangunan (redaman{' '}
                    <span className="rf-num font-medium text-ink">
                      {formatFsplDb(deltaFsplDb)} dB
                    </span>{' '}
                    lebih rendah dari{' '}
                    <span className="font-medium text-ink">
                      {higherLossBand.shortLabel}
                    </span>
                    ).
                  </>
                )}{' '}
                {isEqualBandwidth ? (
                  <>
                    Lebar pita keduanya sama (
                    <span className="rf-num font-medium text-ink">
                      {formatFrequency(bandA.bandwidthMHz)}
                    </span>
                    ).
                  </>
                ) : (
                  <>
                    Sebaliknya,{' '}
                    <span className="font-medium text-ink">
                      {widerBand.shortLabel}
                    </span>{' '}
                    menyediakan lebar pita{' '}
                    <span className="rf-num font-medium text-ink">
                      {ratioFormatter.format(bandwidthRatio)}×
                    </span>{' '}
                    lebih besar (
                    <span className="rf-num font-medium text-ink">
                      {formatFrequency(widerBand.bandwidthMHz)}
                    </span>{' '}
                    vs.{' '}
                    <span className="rf-num font-medium text-ink">
                      {formatFrequency(narrowerBand.bandwidthMHz)}
                    </span>
                    ) untuk kapasitas trafik lebih tinggi.
                  </>
                )}
              </p>
            )}
          </div>
        </div>

        <div className="min-w-0 xl:col-span-6 xl:pl-6">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">
              Selisih redaman Pita A dan Pita B pada jarak 0,1 - 50 km
            </h3>
            <span className="rf-num text-xs text-ink-muted">Overlay FSPL</span>
          </div>

          <div className="h-[320px] w-full min-w-0 border-y border-border bg-surface py-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
              >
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

                <Tooltip
                  content={
                    <CompareChartTooltip
                      labelA={bandA.shortLabel}
                      labelB={bandB.shortLabel}
                    />
                  }
                />

                <Legend
                  wrapperStyle={{
                    fontSize: 12,
                    paddingTop: 6,
                  }}
                  formatter={(value: string) => (
                    <span style={{ color: 'var(--color-ink)' }}>{value}</span>
                  )}
                  iconType="plainline"
                />

                <Line
                  name={`Pita A: ${bandA.shortLabel}`}
                  type="monotone"
                  dataKey="fsplA"
                  stroke={COLOR_BAND_A}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                  activeDot={{
                    r: 4,
                    fill: COLOR_BAND_A,
                    stroke: 'var(--color-surface)',
                    strokeWidth: 2,
                  }}
                />

                <Line
                  name={`Pita B: ${bandB.shortLabel}`}
                  type="monotone"
                  dataKey="fsplB"
                  stroke={COLOR_BAND_B}
                  strokeWidth={2}
                  strokeDasharray="6 3"
                  dot={false}
                  isAnimationActive={false}
                  activeDot={{
                    r: 4,
                    fill: COLOR_BAND_B,
                    stroke: 'var(--color-surface)',
                    strokeWidth: 2,
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
