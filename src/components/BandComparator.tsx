import { ArrowLeftRight, GitCompareArrows, Info } from "lucide-react";
import { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LICENSE_TYPE_META } from "../data/spectrumBands";
import {
  calculateFsplDb,
  calculateWavelengthMeters,
  formatFrequency,
  generateFsplCurve,
  getBandCenterFrequencyMHz,
} from "../lib/rfMath";
import type { SpectrumBand } from "../types/spectrum";

export interface BandComparatorProps {
  bands: readonly SpectrumBand[];
  bandAId: string;
  bandBId: string;
  onBandAChange: (bandId: string) => void;
  onBandBChange: (bandId: string) => void;
  onSwapBands: () => void;
}

const COLOR_BAND_A = "#0284c7";
const COLOR_BAND_B = "#d97706";
const MAX_DISTANCE_KM = 50;

const COMPARE_PRESETS = [
  { label: "n28 vs n41", bandAId: "cell-n28-700", bandBId: "cell-n41-2600" },
  {
    label: "Wi-Fi 2,4 vs 5,8 GHz",
    bandAId: "wifi-2g4",
    bandBId: "wifi-5g-5800",
  },
  {
    label: "n28 vs n258",
    bandAId: "cell-n28-700",
    bandBId: "cell-n258-26ghz",
  },
] as const;

const fsplFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const wavelengthMeterFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 4,
});

const wavelengthCmFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const ratioFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

const distanceFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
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
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-sm">
      <p className="rf-num font-medium text-ink-muted">
        Jarak: {distanceFormatter.format(point.distanceKm)} km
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
          <span className="font-semibold">
            {fsplFormatter.format(point.fsplA)} dB
          </span>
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
          <span className="font-semibold">
            {fsplFormatter.format(point.fsplB)} dB
          </span>
        </p>
      </div>
      <p className="rf-num mt-1 border-t border-border pt-1 text-[11px] text-ink-muted">
        Selisih (ΔFSPL):{" "}
        <span className="font-semibold text-ink">
          {fsplFormatter.format(point.deltaDb)} dB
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
  const bandB =
    bands.find((band) => band.id === bandBId) ?? bands[1] ?? bands[0];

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
    <section
      aria-labelledby="band-comparator-heading"
      className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompareArrows
            className="h-4 w-4 text-ink-muted"
            aria-hidden="true"
          />
          <h2
            id="band-comparator-heading"
            className="text-sm font-semibold text-ink"
          >
            Pembanding 2 Pita
          </h2>
        </div>
        <span className="rf-num text-[11px] text-ink-muted">
          Side-by-side · FSPL
        </span>
      </div>

      {/* Popular comparison presets */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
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
              className={`rf-num cursor-pointer rounded-md border px-2 py-0.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular ${
                isActive
                  ? "border-ink bg-ink font-medium text-surface"
                  : "border-border bg-canvas text-ink hover:border-ink-muted/40 hover:bg-surface"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Band A / B Selectors + Swap */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-lg border border-border bg-canvas/60 p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end">
        <div className="min-w-0">
          <label
            htmlFor="compare-band-a-select"
            className="mb-1 flex items-center gap-1.5 text-xs font-medium text-ink"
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
            className="w-full min-w-0 cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-2 text-xs font-medium text-ink focus:border-cat-cellular focus:outline-none focus:ring-2 focus:ring-cat-cellular/20"
          >
            {bands.map((band) => (
              <option key={band.id} value={band.id}>
                {band.shortLabel} ({formatFrequency(band.minMHz)} –{" "}
                {formatFrequency(band.maxMHz)})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onSwapBands}
          aria-label="Tukar posisi Pita A dan Pita B"
          title="Tukar Pita A dan Pita B"
          className="inline-flex h-8 w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular sm:w-8 sm:px-0"
        >
          <ArrowLeftRight
            className="h-3.5 w-3.5 text-ink-muted"
            aria-hidden="true"
          />
          <span className="sm:sr-only">Tukar Pita</span>
        </button>

        <div className="min-w-0">
          <label
            htmlFor="compare-band-b-select"
            className="mb-1 flex items-center gap-1.5 text-xs font-medium text-ink"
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
            className="w-full min-w-0 cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-2 text-xs font-medium text-ink focus:border-cat-cellular focus:outline-none focus:ring-2 focus:ring-cat-cellular/20"
          >
            {bands.map((band) => (
              <option key={band.id} value={band.id}>
                {band.shortLabel} ({formatFrequency(band.minMHz)} –{" "}
                {formatFrequency(band.maxMHz)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Side-by-side comparison table */}
      <div
        role="region"
        aria-label="Tabel perbandingan 2 pita"
        tabIndex={0}
        className="mt-4 overflow-x-auto rounded-lg border border-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cat-cellular"
      >
        <table className="w-full min-w-[320px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-canvas/80">
              <th className="px-3 py-2 font-semibold text-ink-muted">
                Parameter
              </th>
              <th className="px-3 py-2 font-semibold text-ink">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: COLOR_BAND_A }}
                    aria-hidden="true"
                  />
                  <span>{bandA.shortLabel}</span>
                </span>
              </th>
              <th className="px-3 py-2 font-semibold text-ink">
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
          <tbody className="divide-y divide-border bg-surface">
            <tr>
              <th className="px-3 py-2 font-normal text-ink-muted">
                Rentang Frekuensi
              </th>
              <td className="rf-num px-3 py-2 text-ink">
                {formatFrequency(bandA.minMHz)} –{" "}
                {formatFrequency(bandA.maxMHz)}
              </td>
              <td className="rf-num px-3 py-2 text-ink">
                {formatFrequency(bandB.minMHz)} –{" "}
                {formatFrequency(bandB.maxMHz)}
              </td>
            </tr>
            <tr>
              <th className="px-3 py-2 font-normal text-ink-muted">
                Frekuensi Tengah
              </th>
              <td className="rf-num px-3 py-2 font-medium text-ink">
                {formatFrequency(centerA)}
              </td>
              <td className="rf-num px-3 py-2 font-medium text-ink">
                {formatFrequency(centerB)}
              </td>
            </tr>
            <tr>
              <th className="px-3 py-2 font-normal text-ink-muted">
                Lebar Pita
              </th>
              <td className="rf-num px-3 py-2 font-medium text-ink">
                {formatFrequency(bandA.bandwidthMHz)}
              </td>
              <td className="rf-num px-3 py-2 font-medium text-ink">
                {formatFrequency(bandB.bandwidthMHz)}
              </td>
            </tr>
            <tr>
              <th className="px-3 py-2 font-normal text-ink-muted">
                Moda / Izin
              </th>
              <td className="px-3 py-2 text-ink">
                {bandA.duplexMode === "Simplex / Broadcast"
                  ? "Broadcast"
                  : bandA.duplexMode}{" "}
                · {LICENSE_TYPE_META[bandA.licenseType].shortLabel}
              </td>
              <td className="px-3 py-2 text-ink">
                {bandB.duplexMode === "Simplex / Broadcast"
                  ? "Broadcast"
                  : bandB.duplexMode}{" "}
                · {LICENSE_TYPE_META[bandB.licenseType].shortLabel}
              </td>
            </tr>
            <tr>
              <th className="px-3 py-2 font-normal text-ink-muted">
                Panjang Gelombang (λ)
              </th>
              <td className="rf-num px-3 py-2 text-ink">
                {wavelengthMeterFormatter.format(wavelengthA)} m{" "}
                <span className="text-[11px] text-ink-muted">
                  ({wavelengthCmFormatter.format(wavelengthA * 100)} cm)
                </span>
              </td>
              <td className="rf-num px-3 py-2 text-ink">
                {wavelengthMeterFormatter.format(wavelengthB)} m{" "}
                <span className="text-[11px] text-ink-muted">
                  ({wavelengthCmFormatter.format(wavelengthB * 100)} cm)
                </span>
              </td>
            </tr>
            <tr>
              <th className="px-3 py-2 font-normal text-ink-muted">
                FSPL (1 km)
              </th>
              <td className="rf-num px-3 py-2 font-semibold text-ink">
                {fsplFormatter.format(fsplA1km)} dB
              </td>
              <td className="rf-num px-3 py-2 font-semibold text-ink">
                {fsplFormatter.format(fsplB1km)} dB
              </td>
            </tr>
            <tr>
              <th className="px-3 py-2 font-normal text-ink-muted">
                FSPL (5 km)
              </th>
              <td className="rf-num px-3 py-2 font-semibold text-ink">
                {fsplFormatter.format(fsplA5km)} dB
              </td>
              <td className="rf-num px-3 py-2 font-semibold text-ink">
                {fsplFormatter.format(fsplB5km)} dB
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* ΔFSPL Summary Banner */}
      <div className="mt-3 rounded-lg border border-border bg-canvas/70 px-3.5 py-2.5 text-xs">
        {isSameBand || isEqualLoss ? (
          <p className="text-ink-muted">
            Selisih redaman (
            <span className="rf-num font-semibold text-ink">ΔFSPL</span>
            ): <span className="rf-num font-semibold text-ink">0,00 dB</span> —
            kedua pita memiliki frekuensi tengah dan redaman ruang bebas yang
            sama.
          </p>
        ) : (
          <p className="leading-relaxed text-ink">
            <span className="font-semibold">ΔFSPL:</span>{" "}
            <span className="rf-num font-semibold">
              {fsplFormatter.format(deltaFsplDb)} dB
            </span>{" "}
            — <span className="font-semibold">{lowerLossBand.shortLabel}</span>{" "}
            memiliki redaman lebih rendah daripada{" "}
            <span className="font-semibold">{higherLossBand.shortLabel}</span>{" "}
            di seluruh jarak (konstan pada skala logaritmik), setara jangkauan
            ruang bebas sekitar{" "}
            <span className="rf-num font-semibold">
              {ratioFormatter.format(freeSpaceRangeFactor)}×
            </span>{" "}
            lebih jauh pada redaman yang sama.
          </p>
        )}
      </div>

      {/* Trade-off Analysis Card */}
      <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-border bg-canvas/40 px-3.5 py-2.5 text-xs leading-relaxed">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
          aria-hidden="true"
        />
        <div className="space-y-1 text-ink-muted">
          <p className="font-semibold text-ink">
            Ringkasan Trade-off Cakupan vs. Kapasitas
          </p>
          {isSameBand ? (
            <p>
              Pita A dan Pita B saat ini menunjuk ke pita yang sama (
              <span className="font-medium text-ink">{bandA.shortLabel}</span>).
              Pilih pita kedua yang berbeda atau klik salah satu preset di atas
              untuk melihat perbandingan cakupan dan kapasitas.
            </p>
          ) : (
            <p>
              {isEqualLoss ? (
                <>
                  Kedua pita memiliki karakteristik propagasi ruang bebas yang
                  setara.
                </>
              ) : (
                <>
                  <span className="font-medium text-ink">
                    {lowerLossBand.shortLabel}
                  </span>{" "}
                  unggul dalam cakupan dan penetrasi bangunan karena panjang
                  gelombang lebih besar (redaman{" "}
                  <span className="rf-num font-medium text-ink">
                    {fsplFormatter.format(deltaFsplDb)} dB
                  </span>{" "}
                  lebih rendah).
                </>
              )}{" "}
              {isEqualBandwidth ? (
                <>
                  Total lebar pita keduanya sama (
                  <span className="rf-num font-medium text-ink">
                    {formatFrequency(bandA.bandwidthMHz)}
                  </span>
                  ).
                </>
              ) : (
                <>
                  Sementara itu,{" "}
                  <span className="font-medium text-ink">
                    {widerBand.shortLabel}
                  </span>{" "}
                  menyediakan lebar pita{" "}
                  <span className="rf-num font-medium text-ink">
                    {ratioFormatter.format(bandwidthRatio)}×
                  </span>{" "}
                  lebih besar (
                  <span className="rf-num font-medium text-ink">
                    {formatFrequency(widerBand.bandwidthMHz)}
                  </span>{" "}
                  vs.{" "}
                  <span className="rf-num font-medium text-ink">
                    {formatFrequency(narrowerBand.bandwidthMHz)}
                  </span>
                  ) sehingga mendukung kapasitas trafik lebih tinggi.
                </>
              )}
            </p>
          )}
        </div>
      </div>

      {/* Overlay FSPL Line Chart */}
      <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xs font-semibold text-ink">
            Perbandingan Kurva FSPL (Overlay)
          </h3>
          <span className="rf-num text-[11px] text-ink-muted">0,1 – 50 km</span>
        </div>

        <div className="h-[260px] w-full min-w-0 rounded-lg border border-border bg-surface p-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 12, right: 14, left: -8, bottom: 4 }}
            >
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
                  fill: "#475569",
                  fontFamily: "var(--font-mono)",
                }}
              />

              <YAxis
                domain={yDomain}
                tickFormatter={(value: number) => `${value} dB`}
                stroke="#cbd5e1"
                width={62}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                  fontFamily: "var(--font-mono)",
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
                wrapperStyle={{ fontSize: 11, paddingTop: 4 }}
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
                  stroke: "#ffffff",
                  strokeWidth: 2,
                }}
              />

              <Line
                name={`Pita B: ${bandB.shortLabel}`}
                type="monotone"
                dataKey="fsplB"
                stroke={COLOR_BAND_B}
                strokeWidth={2}
                strokeDasharray={isSameBand ? "5 4" : undefined}
                dot={false}
                isAnimationActive={false}
                activeDot={{
                  r: 4,
                  fill: COLOR_BAND_B,
                  stroke: "#ffffff",
                  strokeWidth: 2,
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
