import { CloudRain, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SERVICE_CATEGORY_META } from '../data/spectrumBands';
import { fetchLiveMidpointWeather } from '../lib/geoApi';
import {
  calculateFsplDb,
  calculateRainAttenuationDb,
  formatDistanceKm,
  formatFrequency,
  formatFsplDb,
  getBandCenterFrequencyMHz,
} from '../lib/rfMath';
import type {
  GeoApiStatus,
  GeoPoint,
  LinkBudgetInput,
  LinkBudgetResult,
  LinkQualityStatus,
  LiveWeatherData,
  PresetScenario,
  RainConditionPreset,
  SpectrumBand,
} from '../types/spectrum';
import { Badge, type BadgeVariant } from './ui/Badge';
import { Button } from './ui/Button';
import { KpiMetric } from './ui/KpiMetric';

export interface RfLinkParams {
  txPowerDbm: number;
  txAntennaGainDbi: number;
  rxAntennaGainDbi: number;
  txCableLossDb: number;
  rxCableLossDb: number;
  bandwidthMHz: number;
  rxSensitivityDbm: number;
}

export interface RfCalculatorProps {
  selectedBand: SpectrumBand;
  presets: readonly PresetScenario[];
  activePresetId: string | null;
  onSelectPreset: (preset: PresetScenario) => void;
  linkInput: LinkBudgetInput;
  linkResult: LinkBudgetResult;
  onLinkParamsChange: (patch: Partial<RfLinkParams>) => void;
  onFreqMHzChange: (freqMHz: number | null) => void;
  onTowerHeightsChange: (txHeightM: number, rxHeightM: number) => void;
  rainPreset: RainConditionPreset;
  onRainChange: (preset: RainConditionPreset, rateMmHr: number) => void;
  liveWeather: LiveWeatherData | null;
  weatherStatus: GeoApiStatus;
  weatherMessage: string;
  onWeatherStateChange: (state: {
    weather: LiveWeatherData | null;
    status: GeoApiStatus;
    message: string;
  }) => void;
  txPoint: GeoPoint;
  rxPoint: GeoPoint;
}

const RAIN_OVERRIDES: readonly {
  preset: Exclude<RainConditionPreset, 'live'>;
  label: string;
  rateMmHr: number;
}[] = [
  { preset: 'clear', label: 'Cerah (0 mm/jam)', rateMmHr: 0 },
  { preset: 'moderate', label: 'Hujan Sedang (25 mm/jam)', rateMmHr: 25 },
  { preset: 'tropical-heavy', label: 'Hujan Deras Tropis (75 mm/jam)', rateMmHr: 75 },
];

const STATUS_META: Record<
  LinkQualityStatus,
  { label: string; variant: BadgeVariant; tone: 'success' | 'accent' | 'warning' | 'danger' }
> = {
  EXCELLENT: { label: 'Sangat Baik (>= 20 dB)', variant: 'success', tone: 'success' },
  GOOD: { label: 'Baik (10-19,9 dB)', variant: 'accent', tone: 'accent' },
  MARGINAL: { label: 'Marginal (0-9,9 dB)', variant: 'warning', tone: 'warning' },
  NO_LINK: { label: 'Putus (< 0 dB)', variant: 'danger', tone: 'danger' },
};

const dbFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

const mbpsFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

interface SignalCurvePoint {
  distanceKm: number;
  rslClearDbm: number;
  rslWithRainDbm: number;
}

interface SignalTooltipPayloadItem {
  payload?: SignalCurvePoint;
}

function SignalChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly SignalTooltipPayloadItem[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }

  return (
    <div className="surface-elevated rounded-xl px-3 py-2 text-xs">
      <p className="rf-num font-medium text-ink-muted">
        Jarak: {formatDistanceKm(point.distanceKm)} km
      </p>
      <p className="rf-num mt-0.5 font-semibold text-ink">
        RSL + Hujan: {dbFormatter.format(point.rslWithRainDbm)} dBm
      </p>
      <p className="rf-num text-[11px] text-ink-muted">
        RSL Cerah: {dbFormatter.format(point.rslClearDbm)} dBm
      </p>
    </div>
  );
}

function parseNumericField(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (cleaned.length === 0) {
    return null;
  }
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function RfCalculator({
  selectedBand,
  presets,
  activePresetId,
  onSelectPreset,
  linkInput,
  linkResult,
  onLinkParamsChange,
  onFreqMHzChange,
  onTowerHeightsChange,
  rainPreset,
  onRainChange,
  liveWeather,
  weatherStatus,
  weatherMessage,
  onWeatherStateChange,
  txPoint,
  rxPoint,
}: RfCalculatorProps) {
  const [manualFreqOverride, setManualFreqOverride] = useState<{
    bandId: string;
    value: string;
  } | null>(null);
  const weatherAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      weatherAbortRef.current?.abort();
    };
  }, []);

  const catMeta = SERVICE_CATEGORY_META[selectedBand.category];
  const centerFreqMHz = getBandCenterFrequencyMHz(selectedBand);
  const isManualFreq =
    manualFreqOverride !== null && manualFreqOverride.bandId === selectedBand.id;
  const freqDisplay = isManualFreq
    ? manualFreqOverride.value
    : String(centerFreqMHz);
  const parsedFreq = parseNumericField(freqDisplay);
  const effectiveFreqMHz =
    parsedFreq !== null && parsedFreq > 0 ? parsedFreq : linkInput.freqMHz;

  const statusMeta = STATUS_META[linkResult.status];
  const eirpComp = linkResult.eirpCompliance;

  const handleSyncWeather = () => {
    weatherAbortRef.current?.abort();
    const controller = new AbortController();
    weatherAbortRef.current = controller;

    onWeatherStateChange({
      weather: liveWeather,
      status: 'loading',
      message: 'Menyinkronkan cuaca live titik tengah lintasan...',
    });

    void fetchLiveMidpointWeather(txPoint, rxPoint, controller.signal).then(
      (res) => {
        if (controller.signal.aborted) {
          return;
        }
        if (res.mode === 'online' && res.weather) {
          onWeatherStateChange({
            weather: res.weather,
            status: 'live',
            message: res.message,
          });
          onRainChange('live', res.weather.rainRateMmHr);
        } else {
          onWeatherStateChange({
            weather: null,
            status: 'offline',
            message: res.message,
          });
        }
      },
    );
  };

  const chartMaxDistKm = useMemo(
    () => Math.max(20, Math.ceil((Math.max(1, linkResult.distanceKm) * 1.6) / 5) * 5),
    [linkResult.distanceKm],
  );

  const signalCurveData = useMemo<SignalCurvePoint[]>(() => {
    const steps = 28;
    const points: SignalCurvePoint[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const dist =
        i === 0 ? 0.2 : Number(((chartMaxDistKm * i) / steps).toFixed(2));
      const fspl = calculateFsplDb(effectiveFreqMHz, dist);
      const rain = calculateRainAttenuationDb(
        effectiveFreqMHz,
        dist,
        linkInput.rainRateMmHr,
      );
      const rslClear =
        linkResult.eirpDbm -
        fspl +
        linkInput.rxAntennaGainDbi -
        linkInput.rxCableLossDb;
      points.push({
        distanceKm: dist,
        rslClearDbm: Number(rslClear.toFixed(2)),
        rslWithRainDbm: Number((rslClear - rain).toFixed(2)),
      });
    }
    return points;
  }, [
    chartMaxDistKm,
    effectiveFreqMHz,
    linkInput.rainRateMmHr,
    linkInput.rxAntennaGainDbi,
    linkInput.rxCableLossDb,
    linkResult.eirpDbm,
  ]);

  const yDomain = useMemo<[number, number]>(() => {
    const allVals = [
      linkInput.rxSensitivityDbm,
      linkResult.rslDbm,
      ...signalCurveData.flatMap((pt) => [pt.rslClearDbm, pt.rslWithRainDbm]),
    ].filter((v) => Number.isFinite(v));
    if (allVals.length === 0) {
      return [-110, -20];
    }
    const minV = Math.min(...allVals);
    const maxV = Math.max(...allVals);
    return [Math.floor((minV - 8) / 10) * 10, Math.ceil((maxV + 8) / 10) * 10];
  }, [linkInput.rxSensitivityDbm, linkResult.rslDbm, signalCurveData]);

  const handleParamInput = (
    key: keyof RfLinkParams,
    raw: string,
    allowNegative: boolean,
  ) => {
    const num = parseNumericField(raw);
    if (num === null) {
      return;
    }
    if (!allowNegative && num < 0) {
      return;
    }
    if (key === 'bandwidthMHz' && num <= 0) {
      return;
    }
    onLinkParamsChange({ [key]: num });
  };

  return (
    <div className="space-y-6">
      {/* 4 Indonesian Scenario Presets Bar */}
      <div className="space-y-2 border-b border-border pb-4">
        <p className="text-xs font-semibold text-ink">
          Preset Skenario Indonesia (1 Klik)
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {presets.map((preset) => {
            const isActive = preset.id === activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setManualFreqOverride(null);
                  onFreqMHzChange(null);
                  onSelectPreset(preset);
                }}
                aria-pressed={isActive}
                className={`flex min-h-[58px] min-w-0 flex-col items-start justify-between rounded-xl px-3.5 py-2.5 text-left backdrop-blur-md transition-[background-color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? 'bg-sky-500/[0.12] text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_4px_14px_-4px_rgba(0,98,214,0.34)] dark:bg-sky-400/[0.18] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(56,189,248,0.4)]'
                    : 'bg-white/60 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_8px_-3px_rgba(13,19,32,0.12)] hover:bg-white/88 dark:bg-white/[0.06] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_-3px_rgba(0,0,0,0.45)] dark:hover:bg-white/[0.12]'
                }`}
              >
                <span className="text-xs leading-snug font-semibold text-ink">
                  {preset.title}
                </span>
                <span className="rf-num mt-1 text-[11px] text-ink-muted">
                  Tx {preset.txPowerDbm} dBm · {preset.txAntennaGainDbi} dBi ·{' '}
                  {preset.rainRateMmHr} mm/jam
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: RF Parameters & Weather | Results & Signal Chart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:gap-0">
        {/* Left: Controls */}
        <div className="min-w-0 space-y-5 xl:col-span-5 xl:border-r xl:border-border xl:pr-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-ink-muted">
              Pita aktif:{' '}
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: catMeta.hex }}
                  aria-hidden="true"
                />
                {selectedBand.shortLabel}
              </span>
            </p>
            {isManualFreq && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setManualFreqOverride(null);
                  onFreqMHzChange(null);
                }}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Ikuti Tengah Pita</span>
              </Button>
            )}
          </div>

          {/* Numeric RF Inputs Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <label
                htmlFor="lb-freq-mhz"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Frekuensi Referensi (MHz)
              </label>
              <input
                id="lb-freq-mhz"
                type="text"
                inputMode="decimal"
                value={freqDisplay}
                onChange={(event) => {
                  const raw = event.target.value;
                  setManualFreqOverride({
                    bandId: selectedBand.id,
                    value: raw,
                  });
                  const parsed = parseNumericField(raw);
                  if (parsed !== null && parsed > 0) {
                    onFreqMHzChange(parsed);
                  }
                }}
                aria-invalid={parsedFreq === null || parsedFreq <= 0}
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-3 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
              />
              <p className="mt-1 text-[11px] text-ink-muted">
                {formatFrequency(effectiveFreqMHz)}
              </p>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="lb-bw-mhz"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Bandwidth Kanal (MHz)
              </label>
              <input
                id="lb-bw-mhz"
                type="number"
                min={0.05}
                step={0.125}
                value={linkInput.bandwidthMHz}
                onChange={(event) =>
                  handleParamInput('bandwidthMHz', event.target.value, false)
                }
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-3 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="lb-tx-power"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Daya Tx (dBm)
              </label>
              <input
                id="lb-tx-power"
                type="number"
                step={0.5}
                value={linkInput.txPowerDbm}
                onChange={(event) =>
                  handleParamInput('txPowerDbm', event.target.value, true)
                }
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-3 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="lb-rx-sens"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Sensitivitas Rx (dBm)
              </label>
              <input
                id="lb-rx-sens"
                type="number"
                step={1}
                value={linkInput.rxSensitivityDbm}
                onChange={(event) =>
                  handleParamInput('rxSensitivityDbm', event.target.value, true)
                }
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-3 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="lb-tx-gain"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Gain Antena Tx (dBi)
              </label>
              <input
                id="lb-tx-gain"
                type="number"
                step={0.5}
                value={linkInput.txAntennaGainDbi}
                onChange={(event) =>
                  handleParamInput('txAntennaGainDbi', event.target.value, false)
                }
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-3 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="lb-rx-gain"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Gain Antena Rx (dBi)
              </label>
              <input
                id="lb-rx-gain"
                type="number"
                step={0.5}
                value={linkInput.rxAntennaGainDbi}
                onChange={(event) =>
                  handleParamInput('rxAntennaGainDbi', event.target.value, false)
                }
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-3 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="lb-tx-loss"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Cable Loss Tx (dB)
              </label>
              <input
                id="lb-tx-loss"
                type="number"
                min={0}
                step={0.5}
                value={linkInput.txCableLossDb}
                onChange={(event) =>
                  handleParamInput('txCableLossDb', event.target.value, false)
                }
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-3 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="lb-rx-loss"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Cable Loss Rx (dB)
              </label>
              <input
                id="lb-rx-loss"
                type="number"
                min={0}
                step={0.5}
                value={linkInput.rxCableLossDb}
                onChange={(event) =>
                  handleParamInput('rxCableLossDb', event.target.value, false)
                }
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-3 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="lb-tx-tower"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Tinggi Menara Tx (m)
              </label>
              <input
                id="lb-tx-tower"
                type="number"
                min={0}
                max={300}
                step={1}
                value={linkInput.txTowerHeightM}
                onChange={(event) => {
                  const val = parseNumericField(event.target.value);
                  if (val !== null && val >= 0 && val <= 300) {
                    onTowerHeightsChange(val, linkInput.rxTowerHeightM);
                  }
                }}
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-3 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="lb-rx-tower"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Tinggi Menara Rx (m)
              </label>
              <input
                id="lb-rx-tower"
                type="number"
                min={0}
                max={300}
                step={1}
                value={linkInput.rxTowerHeightM}
                onChange={(event) => {
                  const val = parseNumericField(event.target.value);
                  if (val !== null && val >= 0 && val <= 300) {
                    onTowerHeightsChange(linkInput.txTowerHeightM, val);
                  }
                }}
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-3 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
              />
            </div>
          </div>

          {/* Live Weather Sync & Manual Rain Overrides */}
          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">
                  Cuaca Live &amp; Rain Fade
                </p>
                <p className="text-[11px] text-ink-muted">
                  Titik tengah lintasan via Open-Meteo Weather.
                </p>
              </div>
              <Badge
                variant={
                  weatherStatus === 'live'
                    ? 'success'
                    : weatherStatus === 'offline'
                      ? 'warning'
                      : weatherStatus === 'loading'
                        ? 'accent'
                        : 'neutral'
                }
                dot={weatherStatus !== 'idle'}
              >
                {weatherStatus === 'live'
                  ? 'Online'
                  : weatherStatus === 'offline'
                    ? 'Mode Offline / Manual'
                    : weatherStatus === 'loading'
                      ? 'Memuat...'
                      : 'Manual'}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={weatherStatus === 'loading'}
                onClick={handleSyncWeather}
              >
                <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sinkronkan Cuaca Live</span>
              </Button>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="lb-rain-rate"
                  className="text-[11px] text-ink-muted"
                >
                  Hujan:
                </label>
                <input
                  id="lb-rain-rate"
                  type="number"
                  min={0}
                  max={200}
                  step={1}
                  value={linkInput.rainRateMmHr}
                  onChange={(event) => {
                    const val = parseNumericField(event.target.value);
                    if (val !== null && val >= 0 && val <= 200) {
                      const nextPreset: RainConditionPreset =
                        val === 0
                          ? 'clear'
                          : val === 75
                            ? 'tropical-heavy'
                            : 'moderate';
                      onRainChange(nextPreset, val);
                    }
                  }}
                  className="rf-num min-h-[44px] w-20 rounded-xl border border-border-control bg-surface-subtle px-2.5 py-1 text-base text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[34px] sm:text-xs"
                />
                <span className="rf-num text-[11px] text-ink-muted">mm/jam</span>
              </div>
            </div>

            <div
              role="group"
              aria-label="Preset kondisi curah hujan manual"
              className="flex flex-wrap gap-1.5"
            >
              {RAIN_OVERRIDES.map((item) => {
                const isActive =
                  rainPreset === item.preset &&
                  Math.abs(linkInput.rainRateMmHr - item.rateMmHr) < 0.01;
                return (
                  <button
                    key={item.preset}
                    type="button"
                    onClick={() => onRainChange(item.preset, item.rateMmHr)}
                    aria-pressed={isActive}
                    className={`min-h-[44px] rounded-lg px-2.5 py-1 text-xs font-medium backdrop-blur-md transition-[background-color,box-shadow,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[32px] ${
                      isActive
                        ? 'bg-accent-fill text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_10px_-2px_rgba(0,98,214,0.42)] hover:bg-accent-fill-hover'
                        : 'bg-white/66 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_6px_-2px_rgba(13,19,32,0.12)] hover:bg-white/90 dark:bg-white/[0.08] dark:text-[#e2e8f0] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_-2px_rgba(0,0,0,0.45)] dark:hover:bg-white/[0.15]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {liveWeather && (
              <p className="rf-num text-[11px] text-ink-muted">
                Cuaca live: {liveWeather.rainRateMmHr} mm/jam · Suhu{' '}
                {liveWeather.temperatureC} °C · Kelembapan{' '}
                {liveWeather.relativeHumidityPct}%
              </p>
            )}

            {weatherMessage && (
              <p
                role="status"
                className={`text-[11px] ${
                  weatherStatus === 'offline'
                    ? 'font-medium text-status-warning-ink'
                    : 'text-ink-muted'
                }`}
              >
                {weatherMessage}
              </p>
            )}
          </div>
        </div>

        {/* Right: Full Link Budget KPIs + Signal Curve */}
        <div className="min-w-0 space-y-5 xl:col-span-7 xl:pl-6">
          {/* Status Header + EIRP Compliance Banner */}
          <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-ink">
                Status Tautan:
              </span>
              <Badge variant={statusMeta.variant} dot>
                {statusMeta.label}
              </Badge>
            </div>
            <Badge
              variant={
                !eirpComp.hasLimit
                  ? 'neutral'
                  : eirpComp.isCompliant
                    ? 'success'
                    : 'danger'
              }
              dot={eirpComp.hasLimit}
            >
              {!eirpComp.hasLimit
                ? 'EIRP: Mengikuti IPFR / ISR'
                : eirpComp.isCompliant
                  ? `EIRP Patuh (<= ${eirpComp.maxEirpDbm} dBm)`
                  : `Melebihi EIRP (+${formatFsplDb(Math.abs(eirpComp.marginDb ?? 0))} dB)`}
            </Badge>
          </div>

          <p
            className={`text-xs ${
              eirpComp.hasLimit && !eirpComp.isCompliant
                ? 'font-medium text-status-danger-ink'
                : 'text-ink-muted'
            }`}
          >
            {eirpComp.message}
          </p>

          {/* Primary KPI Grid */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-border py-4 sm:grid-cols-3">
            <KpiMetric
              variant="plain"
              label="EIRP"
              value={dbFormatter.format(linkResult.eirpDbm)}
              unit="dBm"
              tone={
                eirpComp.hasLimit && !eirpComp.isCompliant ? 'danger' : 'default'
              }
            />
            <KpiMetric
              variant="plain"
              label="FSPL"
              value={formatFsplDb(linkResult.fsplDb)}
              unit="dB"
              sublabel={`Jarak ${formatDistanceKm(linkResult.distanceKm)} km`}
            />
            <KpiMetric
              variant="plain"
              label="Diffraction Loss"
              value={formatFsplDb(linkResult.diffractionLossDb)}
              unit="dB"
              tone={linkResult.diffractionLossDb > 0 ? 'warning' : 'success'}
            />
            <KpiMetric
              variant="plain"
              label="Rain Loss"
              value={formatFsplDb(linkResult.rainLossDb)}
              unit="dB"
              tone={linkResult.rainLossDb >= 10 ? 'warning' : 'default'}
              sublabel={`${linkInput.rainRateMmHr} mm/jam`}
            />
            <KpiMetric
              variant="plain"
              label="RSL (Level Terima)"
              value={dbFormatter.format(linkResult.rslDbm)}
              unit="dBm"
              tone="accent"
            />
            <KpiMetric
              variant="plain"
              label="Fade Margin"
              value={dbFormatter.format(linkResult.fadeMarginDb)}
              unit="dB"
              tone={statusMeta.tone}
            />
            <KpiMetric
              variant="plain"
              label="Thermal Noise"
              value={dbFormatter.format(linkResult.thermalNoiseDbm)}
              unit="dBm"
            />
            <KpiMetric
              variant="plain"
              label="SNR"
              value={dbFormatter.format(linkResult.snrDb)}
              unit="dB"
            />
            <KpiMetric
              variant="plain"
              label="Kapasitas Shannon"
              value={mbpsFormatter.format(linkResult.shannonCapacityMbps)}
              unit="Mbps"
              sublabel="Batas teoritis"
            />
          </div>

          {/* Signal Level vs Distance Chart */}
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">
                Sampai jarak berapa RSL tetap di atas sensitivitas Rx?
              </h3>
              <span className="rf-num text-xs text-ink-muted">
                0,2 - {chartMaxDistKm} km
              </span>
            </div>

            <div className="h-[290px] w-full min-w-0 border-y border-border bg-surface py-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={signalCurveData}
                  margin={{ top: 12, right: 18, left: 6, bottom: 12 }}
                >
                  <CartesianGrid
                    stroke="var(--color-chart-grid)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="distanceKm"
                    type="number"
                    domain={[0, chartMaxDistKm]}
                    minTickGap={24}
                    tickMargin={8}
                    tickFormatter={(v: number) => `${Math.round(v)} km`}
                    stroke="var(--color-chart-axis)"
                    tick={{
                      fontSize: 10.5,
                      fill: 'var(--color-chart-tick)',
                      fontFamily: 'var(--font-mono)',
                    }}
                  />
                  <YAxis
                    domain={yDomain}
                    tickFormatter={(v: number) => `${v} dBm`}
                    stroke="var(--color-chart-axis)"
                    width={74}
                    tickMargin={6}
                    padding={{ bottom: 8 }}
                    tick={{
                      fontSize: 10.5,
                      fill: 'var(--color-chart-tick)',
                      fontFamily: 'var(--font-mono)',
                    }}
                  />
                  <Tooltip content={<SignalChartTooltip />} />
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
                  <ReferenceLine
                    y={linkInput.rxSensitivityDbm}
                    stroke="var(--color-status-danger-ink)"
                    strokeDasharray="4 4"
                    label={{
                      value: `Rx Sens ${linkInput.rxSensitivityDbm} dBm`,
                      position: 'insideTopRight',
                      fill: 'var(--color-status-danger-ink)',
                      fontSize: 10.5,
                    }}
                  />
                  <ReferenceLine
                    x={linkResult.distanceKm}
                    stroke="var(--color-accent)"
                    strokeDasharray="3 3"
                    strokeOpacity={0.75}
                  />
                  <Line
                    name="RSL Cerah"
                    type="monotone"
                    dataKey="rslClearDbm"
                    stroke="var(--color-ink-muted)"
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    name="RSL + Rain Fade"
                    type="monotone"
                    dataKey="rslWithRainDbm"
                    stroke="var(--color-accent)"
                    strokeWidth={2.2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  {linkResult.distanceKm > 0 && (
                    <ReferenceDot
                      x={linkResult.distanceKm}
                      y={linkResult.rslDbm}
                      r={5}
                      fill="var(--color-accent)"
                      stroke="var(--color-surface)"
                      strokeWidth={2}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
