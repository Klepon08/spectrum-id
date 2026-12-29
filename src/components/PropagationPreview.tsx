import { motion } from 'motion/react';
import { useState } from 'react';
import { SERVICE_CATEGORY_META } from '../data/spectrumBands';
import {
  calculateFsplDb,
  calculateWavelengthMeters,
  formatDistanceKm,
  formatFsplDb,
  formatWavelengthCm,
  formatWavelengthMeters,
  getBandCenterFrequencyMHz,
} from '../lib/rfMath';
import type { SpectrumBand } from '../types/spectrum';
import { Button } from './ui/Button';
import {
  SegmentedControl,
  type SegmentedControlOption,
} from './ui/SegmentedControl';

export interface PropagationPreviewProps {
  band: SpectrumBand;
  onOpenPlanner: () => void;
}

const PREVIEW_DISTANCES = ['1', '5', '10', '25'] as const;
type PreviewDistanceKey = (typeof PREVIEW_DISTANCES)[number];

const DISTANCE_OPTIONS: readonly SegmentedControlOption<PreviewDistanceKey>[] =
  PREVIEW_DISTANCES.map((km) => ({
    value: km,
    label: `${km} km`,
  }));

const EARTH_RADIUS_KM = 6371;
const K_FACTOR = 4 / 3;

const meterFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function calculateMidpointFresnelM(freqMHz: number, distanceKm: number): number {
  const freqGHz = freqMHz / 1000;
  if (freqGHz <= 0 || distanceKm <= 0) {
    return 0;
  }
  return 8.656 * Math.sqrt(distanceKm / freqGHz);
}

function calculateMidpointEarthBulgeM(distanceKm: number): number {
  if (distanceKm <= 0) {
    return 0;
  }
  const half = distanceKm / 2;
  return ((half * half) / (2 * K_FACTOR * EARTH_RADIUS_KM)) * 1000;
}

function AntennaTower({
  x,
  baseY,
  label,
  color,
}: {
  x: number;
  baseY: number;
  label: string;
  color: string;
}) {
  const topY = baseY - 58;
  return (
    <g>
      {/* Subtle broadcast arcs around masthead */}
      <path
        d={`M ${x - 10} ${topY + 4} A 12 12 0 0 1 ${x - 10} ${topY - 10}`}
        fill="none"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d={`M ${x + 10} ${topY - 10} A 12 12 0 0 1 ${x + 10} ${topY + 4}`}
        fill="none"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d={`M ${x - 16} ${topY + 8} A 19 19 0 0 1 ${x - 16} ${topY - 14}`}
        fill="none"
        stroke={color}
        strokeWidth="1.1"
        strokeLinecap="round"
        opacity="0.3"
      />
      <path
        d={`M ${x + 16} ${topY - 14} A 19 19 0 0 1 ${x + 16} ${topY + 8}`}
        fill="none"
        stroke={color}
        strokeWidth="1.1"
        strokeLinecap="round"
        opacity="0.3"
      />

      {/* Truss tower legs and cross braces */}
      <path
        d={`M ${x - 9} ${baseY} L ${x} ${topY} L ${x + 9} ${baseY}`}
        fill="none"
        stroke="var(--color-ink-muted)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <line
        x1={x - 6.6}
        y1={baseY - 16}
        x2={x + 6.6}
        y2={baseY - 16}
        stroke="var(--color-ink-muted)"
        strokeWidth="1"
        opacity="0.7"
      />
      <line
        x1={x - 4.4}
        y1={baseY - 31}
        x2={x + 4.4}
        y2={baseY - 31}
        stroke="var(--color-ink-muted)"
        strokeWidth="1"
        opacity="0.7"
      />
      <line
        x1={x - 6.6}
        y1={baseY - 16}
        x2={x + 4.4}
        y2={baseY - 31}
        stroke="var(--color-ink-muted)"
        strokeWidth="0.85"
        opacity="0.5"
      />
      <line
        x1={x + 6.6}
        y1={baseY - 16}
        x2={x - 4.4}
        y2={baseY - 31}
        stroke="var(--color-ink-muted)"
        strokeWidth="0.85"
        opacity="0.5"
      />

      {/* Active masthead dot */}
      <circle cx={x} cy={topY - 2} r="4" fill={color} />
      <circle cx={x} cy={topY - 2} r="8" fill={color} opacity="0.18" />

      <text
        x={x}
        y={baseY + 18}
        textAnchor="middle"
        fill="var(--color-ink)"
        fontSize="12"
        fontWeight="600"
        fontFamily="var(--font-sans)"
      >
        {label}
      </text>
    </g>
  );
}

export function PropagationPreview({
  band,
  onOpenPlanner,
}: PropagationPreviewProps) {
  const [distanceKey, setDistanceKey] = useState<PreviewDistanceKey>('5');

  const distanceKm = Number(distanceKey);
  const centerFreqMHz = getBandCenterFrequencyMHz(band);
  const fsplDb = calculateFsplDb(centerFreqMHz, distanceKm);
  const wavelengthM = calculateWavelengthMeters(centerFreqMHz);
  const fresnelRadiusM = calculateMidpointFresnelM(centerFreqMHz, distanceKm);
  const fresnel60M = fresnelRadiusM * 0.6;
  const earthBulgeM = calculateMidpointEarthBulgeM(distanceKm);
  const catMeta = SERVICE_CATEGORY_META[band.category];

  // Scale visual Fresnel ellipse thickness gently between 14px and 46px based on real F1
  const visualRx = 318;
  const visualRy = Math.max(15, Math.min(44, fresnelRadiusM * 1.15));
  const visualRy60 = visualRy * 0.6;
  const bulgePx = Math.max(8, Math.min(28, 8 + earthBulgeM * 2.1));
  const mastTopY = 104;
  const groundEdgeY = 162;

  return (
    <section
      aria-labelledby="propagation-preview-heading"
      className="surface-card flex h-full min-w-0 flex-col overflow-hidden rounded-2xl"
    >
      <div className="flex flex-col gap-2.5 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2
            id="propagation-preview-heading"
            className="truncate text-[15px] font-semibold tracking-tight text-ink"
          >
            Analisis Propagasi Ideal: {band.shortLabel}
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Model ruang bebas (k = 4/3). Peta elevasi tanah Leaflet tersedia di
            Fase 8.
          </p>
        </div>

        <SegmentedControl
          layoutId="preview-distance-pill"
          options={DISTANCE_OPTIONS}
          value={distanceKey}
          onChange={setDistanceKey}
          ariaLabel="Pilih jarak simulasi ruang bebas"
          size="sm"
        />
      </div>

      {/* Atmospheric Fresnel & Earth-Curvature Schematic Canvas */}
      <div className="relative flex-1 bg-gradient-to-b from-[#edf3fa] via-[#f5f8fc] to-[#e9eef4] px-3 pt-4 pb-2 dark:from-[#121720] dark:via-[#151b24] dark:to-[#11151b]">
        {/* Subtle technical grid lines (functional coordinate reference) */}
        <svg
          viewBox="0 0 800 225"
          className="h-[225px] w-full sm:h-[250px]"
          role="img"
          aria-label={`Skematik profil ruang bebas Tx ke Rx jarak ${formatDistanceKm(distanceKm)} km untuk pita ${band.shortLabel}, radius Fresnel F1 ${meterFormatter.format(fresnelRadiusM)} meter dan kelengkungan bumi ${meterFormatter.format(earthBulgeM)} meter`}
        >
          <defs>
            <linearGradient
              id="fresnel-core-grad"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={catMeta.hex} stopOpacity="0.22" />
              <stop offset="50%" stopColor={catMeta.hex} stopOpacity="0.1" />
              <stop offset="100%" stopColor={catMeta.hex} stopOpacity="0.22" />
            </linearGradient>
            <linearGradient
              id="ground-horizon-grad"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor="var(--color-border-strong)"
                stopOpacity="0.55"
              />
              <stop
                offset="100%"
                stopColor="var(--color-border-strong)"
                stopOpacity="0.12"
              />
            </linearGradient>
          </defs>

          {/* Subtle range reference ticks */}
          {[160, 280, 400, 520, 640].map((gx) => (
            <line
              key={gx}
              x1={gx}
              y1="26"
              x2={gx}
              y2="178"
              stroke="var(--color-border-strong)"
              strokeWidth="1"
              strokeDasharray="2 5"
              opacity="0.45"
            />
          ))}

          {/* Ground curvature band */}
          <path
            d={`M 0 ${groundEdgeY + 8} Q 400 ${groundEdgeY - bulgePx} 800 ${groundEdgeY + 8} L 800 225 L 0 225 Z`}
            fill="url(#ground-horizon-grad)"
          />
          <path
            d={`M 0 ${groundEdgeY + 8} Q 400 ${groundEdgeY - bulgePx} 800 ${groundEdgeY + 8}`}
            fill="none"
            stroke="var(--color-border-control)"
            strokeWidth="1.25"
            opacity="0.55"
          />

          {/* 1st Fresnel Zone (100% + 60% clearance zone) */}
          <motion.g
            key={`${band.id}-${distanceKey}`}
            initial={{ opacity: 0.4, scaleY: 0.85 }}
            animate={{ opacity: 1, scaleY: 1 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: `400px ${mastTopY}px` }}
          >
            <ellipse
              cx="400"
              cy={mastTopY}
              rx={visualRx}
              ry={visualRy}
              fill={catMeta.hex}
              fillOpacity="0.08"
              stroke={catMeta.hex}
              strokeWidth="1.2"
              strokeDasharray="4 4"
              strokeOpacity="0.55"
            />
            <ellipse
              cx="400"
              cy={mastTopY}
              rx={visualRx}
              ry={visualRy60}
              fill="url(#fresnel-core-grad)"
              stroke={catMeta.hex}
              strokeWidth="1"
              strokeOpacity="0.4"
            />
          </motion.g>

          {/* Direct Line-of-Sight ray */}
          <line
            x1="82"
            y1={mastTopY}
            x2="718"
            y2={mastTopY}
            stroke="var(--color-accent)"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.9"
          />

          {/* Midpoint annotation: real F1 radius & earth curvature */}
          <line
            x1="400"
            y1={mastTopY - visualRy}
            x2="400"
            y2={mastTopY}
            stroke={catMeta.hex}
            strokeWidth="1"
            opacity="0.7"
          />
          <circle cx="400" cy={mastTopY} r="3" fill={catMeta.hex} />

          <text
            x="400"
            y={Math.max(22, mastTopY - visualRy - 10)}
            textAnchor="middle"
            fill="var(--color-ink)"
            fontSize="11.5"
            fontWeight="600"
            fontFamily="var(--font-mono)"
          >
            F₁: {meterFormatter.format(fresnelRadiusM)} m (60%:{' '}
            {meterFormatter.format(fresnel60M)} m)
          </text>

          <text
            x="400"
            y={groundEdgeY - bulgePx + 24}
            textAnchor="middle"
            fill="var(--color-ink-muted)"
            fontSize="11"
            fontFamily="var(--font-sans)"
          >
            Kelengkungan bumi (k = 4/3): {meterFormatter.format(earthBulgeM)} m
          </text>

          {/* Subtle distance indicator line at top */}
          <text
            x="400"
            y={mastTopY + visualRy + 16}
            textAnchor="middle"
            fill="var(--color-ink-muted)"
            fontSize="11"
            fontFamily="var(--font-mono)"
          >
            Lintasan ideal {formatDistanceKm(distanceKm)} km (tanpa halangan)
          </text>

          <AntennaTower
            x={82}
            baseY={groundEdgeY}
            label="Tx"
            color={catMeta.hex}
          />
          <AntennaTower
            x={718}
            baseY={groundEdgeY}
            label="Rx"
            color={catMeta.hex}
          />
        </svg>
      </div>

      {/* Bottom Metric Strip mirroring mockup */}
      <div className="flex flex-col gap-3 border-t border-border bg-surface px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
          <p className="rf-num flex items-baseline gap-1.5">
            <span className="text-base font-semibold tracking-tight text-ink sm:text-[17px]">
              {formatFsplDb(fsplDb)} dB
            </span>
            <span className="font-sans text-xs text-ink-muted">FSPL</span>
          </p>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-border sm:inline-block"
          />

          <p className="rf-num flex items-baseline gap-1.5">
            <span className="text-base font-semibold tracking-tight text-ink sm:text-[17px]">
              {wavelengthM >= 0.1
                ? `${formatWavelengthMeters(wavelengthM)} m`
                : `${formatWavelengthCm(wavelengthM * 100)} cm`}
            </span>
            <span className="font-sans text-xs text-ink-muted">λ</span>
          </p>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-border sm:inline-block"
          />

          <p className="rf-num flex items-baseline gap-1.5">
            <span className="text-base font-semibold tracking-tight text-accent sm:text-[17px]">
              {meterFormatter.format(fresnel60M)} m
            </span>
            <span className="font-sans text-xs text-ink-muted">
              60% Fresnel
            </span>
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenPlanner}
          className="self-start sm:self-auto"
        >
          Buka Link Planner
        </Button>
      </div>
    </section>
  );
}
