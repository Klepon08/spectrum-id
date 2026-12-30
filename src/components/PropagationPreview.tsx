import { Suspense, lazy, useMemo } from 'react';
import { SERVICE_CATEGORY_META } from '../data/spectrumBands';
import type { ResolvedTheme } from '../hooks/useTheme';
import {
  DEFAULT_K_FACTOR,
  calculateEarthBulgeMeters,
  calculateFresnelRadiusMeters,
  formatDistanceKm,
  formatFsplDb,
} from '../lib/rfMath';
import type {
  GeoPoint,
  LinkBudgetResult,
  ManualObstacle,
  SpectrumBand,
  TerrainSample,
} from '../types/spectrum';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { ErrorBoundary } from './ui/ErrorBoundary';

const LazyMiniLinkMapPreview = lazy(() =>
  import('./MiniLinkMapPreview').then((mod) => ({
    default: mod.MiniLinkMapPreview,
  })),
);

export interface PropagationPreviewProps {
  band: SpectrumBand;
  txPoint: GeoPoint;
  rxPoint: GeoPoint;
  txTowerHeightM: number;
  rxTowerHeightM: number;
  freqMHz: number;
  terrainProfile: readonly TerrainSample[];
  obstacles: readonly ManualObstacle[];
  linkResult: LinkBudgetResult;
  resolvedTheme: ResolvedTheme;
  onOpenPlanner: () => void;
}

const dbFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const meterFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function getLocationHeader(txPoint: GeoPoint, rxPoint: GeoPoint): string {
  const txCity = txPoint.label?.split(',')[1]?.trim();
  const rxCity = rxPoint.label?.split(',')[1]?.trim();
  if (txCity && rxCity && txCity.toLowerCase() === rxCity.toLowerCase()) {
    return `${txCity}, Indonesia`;
  }
  const txShort = (txPoint.label ?? 'Tx').split(',')[0].trim();
  const rxShort = (rxPoint.label ?? 'Rx').split(',')[0].trim();
  return `${txShort} ke ${rxShort}`;
}

function MiniTowerIcon({
  x,
  groundY,
  topY,
  color,
  label,
}: {
  x: number;
  groundY: number;
  topY: number;
  color: string;
  label: string;
}) {
  return (
    <g>
      <path
        d={`M ${x - 6} ${topY + 2} A 7 7 0 0 1 ${x - 6} ${topY - 6}`}
        fill="none"
        stroke={color}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d={`M ${x + 6} ${topY - 6} A 7 7 0 0 1 ${x + 6} ${topY + 2}`}
        fill="none"
        stroke={color}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d={`M ${x - 5.5} ${groundY} L ${x} ${topY} L ${x + 5.5} ${groundY}`}
        fill="none"
        stroke="var(--color-ink-muted)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <line
        x1={x - 3.6}
        y1={groundY - (groundY - topY) * 0.42}
        x2={x + 3.6}
        y2={groundY - (groundY - topY) * 0.42}
        stroke="var(--color-ink-muted)"
        strokeWidth="0.9"
        opacity="0.7"
      />
      <circle cx={x} cy={topY - 1} r="2.8" fill={color} />
      <text
        x={x}
        y={groundY + 12}
        textAnchor="middle"
        fill="var(--color-ink)"
        fontSize="10.5"
        fontWeight="600"
        fontFamily="var(--font-sans)"
        paintOrder="stroke"
        stroke="var(--color-surface-subtle)"
        strokeWidth="3"
      >
        {label}
      </text>
    </g>
  );
}

const SVG_W = 760;
const SVG_H = 82;
const X_START = 74;
const X_END = SVG_W - 74;
const PLOT_W = X_END - X_START;

export function PropagationPreview({
  band,
  txPoint,
  rxPoint,
  txTowerHeightM,
  rxTowerHeightM,
  freqMHz,
  terrainProfile,
  obstacles,
  linkResult,
  resolvedTheme,
  onOpenPlanner,
}: PropagationPreviewProps) {
  const catMeta = SERVICE_CATEGORY_META[band.category];
  const hasRealTerrain = terrainProfile.length >= 2;

  const stripGeometry = useMemo(() => {
    const safeDist = Math.max(0.1, linkResult.distanceKm);
    const safeFreq = Math.max(1, freqMHz);
    const samples: {
      d1: number;
      effGroundM: number;
    }[] = [];

    if (hasRealTerrain) {
      const sorted = terrainProfile
        .slice()
        .sort((a, b) => a.distanceKm - b.distanceKm);
      for (const sample of sorted) {
        const d1 = Math.max(0, Math.min(safeDist, sample.distanceKm));
        const d2 = Math.max(0, safeDist - d1);
        const bulgeM = calculateEarthBulgeMeters(d1, d2, DEFAULT_K_FACTOR);
        samples.push({ d1, effGroundM: sample.groundElevationM + bulgeM });
      }
    } else {
      const count = 25;
      for (let i = 0; i < count; i += 1) {
        const ratio = i / (count - 1);
        const d1 = safeDist * ratio;
        const d2 = safeDist - d1;
        const bulgeM = calculateEarthBulgeMeters(d1, d2, DEFAULT_K_FACTOR);
        samples.push({ d1, effGroundM: bulgeM });
      }
    }

    const txGroundM = samples[0]?.effGroundM ?? 0;
    const rxGroundM = samples[samples.length - 1]?.effGroundM ?? 0;
    const txAntM = txGroundM + Math.max(0, txTowerHeightM);
    const rxAntM = rxGroundM + Math.max(0, rxTowerHeightM);

    const midFresnelM = calculateFresnelRadiusMeters(
      safeFreq,
      safeDist / 2,
      safeDist / 2,
    );
    const midBulgeM = calculateEarthBulgeMeters(
      safeDist / 2,
      safeDist / 2,
      DEFAULT_K_FACTOR,
    );

    let minY = Math.min(txGroundM, rxGroundM);
    let maxY = Math.max(txAntM, rxAntM);

    for (const s of samples) {
      minY = Math.min(minY, s.effGroundM);
      maxY = Math.max(maxY, s.effGroundM);
    }

    const span = Math.max(18, maxY - minY);
    const padMin = minY - span * 0.14;
    const padMax = maxY + span * 0.42;

    const toX = (d1: number): number => X_START + (d1 / safeDist) * PLOT_W;
    const toY = (elevM: number): number => {
      const ratio = (elevM - padMin) / Math.max(1, padMax - padMin);
      return 64 - ratio * 46;
    };

    const fullPts = [
      { x: 0, y: toY(txGroundM) + 2 },
      ...samples.map((s) => ({ x: toX(s.d1), y: toY(s.effGroundM) })),
      { x: SVG_W, y: toY(rxGroundM) + 2 },
    ];

    const groundStrokePath = fullPts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const groundFillPath = `${groundStrokePath} L ${SVG_W} ${SVG_H} L 0 ${SVG_H} Z`;

    const txAntY = Math.max(12, Math.min(44, toY(txAntM)));
    const rxAntY = Math.max(12, Math.min(44, toY(rxAntM)));
    const txGroundY = Math.max(txAntY + 18, Math.min(64, toY(txGroundM)));
    const rxGroundY = Math.max(rxAntY + 18, Math.min(64, toY(rxGroundM)));

    // Keep Fresnel ellipse visually readable across bands (700 MHz wider than 26 GHz).
    const visualRy = Math.max(6, Math.min(18, 4.5 + Math.sqrt(midFresnelM) * 2.1));
    const midX = (X_START + X_END) / 2;
    const midY = (txAntY + rxAntY) / 2;
    const angleDeg =
      (Math.atan2(rxAntY - txAntY, X_END - X_START) * 180) / Math.PI;

    return {
      groundStrokePath,
      groundFillPath,
      txAntY,
      rxAntY,
      txGroundY,
      rxGroundY,
      midX,
      midY,
      visualRy,
      angleDeg,
      midFresnelM,
      midBulgeM,
    };
  }, [
    freqMHz,
    hasRealTerrain,
    linkResult.distanceKm,
    rxTowerHeightM,
    terrainProfile,
    txTowerHeightM,
  ]);

  const worstClearancePct = linkResult.minFresnelClearancePct;
  const losStatus =
    worstClearancePct >= 60
      ? {
          label: 'LoS Clear',
          variant: 'success' as const,
        }
      : worstClearancePct >= 0
        ? {
            label: 'LoS Parsial',
            variant: 'warning' as const,
          }
        : {
            label: 'Terhalang',
            variant: 'danger' as const,
          };

  const marginToneClass =
    linkResult.status === 'EXCELLENT'
      ? 'text-status-success-ink'
      : linkResult.status === 'GOOD'
        ? 'text-accent'
        : linkResult.status === 'MARGINAL'
          ? 'text-status-warning-ink'
          : 'text-status-danger-ink';

  const formattedMargin = `${linkResult.fadeMarginDb >= 0 ? '+' : ''}${dbFormatter.format(linkResult.fadeMarginDb)}`;
  const locationHeader = getLocationHeader(txPoint, rxPoint);
  const obstacleNote =
    obstacles.length > 0 ? ` · ${obstacles.length} penghalang aktif` : '';

  return (
    <section
      aria-labelledby="propagation-preview-heading"
      className="surface-sheet flex h-full min-w-0 flex-col overflow-hidden rounded-2xl"
    >
      {/* Header Row matching mockup */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <h2
            id="propagation-preview-heading"
            className="truncate text-[14px] font-semibold tracking-tight text-ink sm:text-[15px]"
          >
            Analisis Link RF: {locationHeader}
          </h2>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            {hasRealTerrain
              ? `Open-Meteo · ${terrainProfile.length} sampel${obstacleNote}`
              : `${band.shortLabel} · k = 4/3${obstacleNote}`}
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={onOpenPlanner}
          className="text-accent-ink hover:bg-accent-soft hover:text-accent-ink"
        >
          Buka Link Planner
        </Button>
      </div>

      {/* Real Indonesia Mini Map (Leaflet + OSM, lazy-loaded) */}
      <ErrorBoundary
        fallbackTitle="Pratinjau peta tidak dapat dimuat"
        fallbackDescription="Buka Link Planner untuk mengatur lintasan Tx/Rx secara manual."
      >
        <Suspense
          fallback={
            <div className="flex h-[200px] w-full items-center justify-center bg-[#e8eef4] text-xs text-ink-muted sm:h-[224px] dark:bg-[#141820]">
              Memuat peta lintasan...
            </div>
          }
        >
          <LazyMiniLinkMapPreview
            txPoint={txPoint}
            rxPoint={rxPoint}
            resolvedTheme={resolvedTheme}
          />
        </Suspense>
      </ErrorBoundary>

      {/* Compact Fresnel & Earth Curvature Strip stretched cleanly to eliminate dead gap */}
      <div className="relative flex flex-1 items-center justify-center bg-slate-900/[0.03] px-2 py-3 dark:bg-white/[0.025]">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          preserveAspectRatio="xMidYMid meet"
          className="block h-full max-h-[144px] min-h-[82px] w-full"
          role="img"
          aria-label={`Strip profil Fresnel dan kelengkungan bumi jarak ${formatDistanceKm(linkResult.distanceKm)} km, radius Fresnel F1 ${meterFormatter.format(stripGeometry.midFresnelM)} meter, status ${losStatus.label}`}
        >
          <path
            d={stripGeometry.groundFillPath}
            fill="var(--color-border-strong)"
            fillOpacity="0.42"
          />
          <path
            d={stripGeometry.groundStrokePath}
            fill="none"
            stroke="var(--color-border-control)"
            strokeWidth="1.2"
          />

          {/* Fresnel Zone 100% + 60% updated smoothly in-place without opacity blink */}
          <g
            transform={`rotate(${stripGeometry.angleDeg.toFixed(2)} ${stripGeometry.midX.toFixed(1)} ${stripGeometry.midY.toFixed(1)})`}
          >
            <ellipse
              cx={stripGeometry.midX}
              cy={stripGeometry.midY}
              rx={PLOT_W / 2}
              ry={stripGeometry.visualRy}
              fill="var(--color-accent)"
              fillOpacity="0.08"
              stroke="var(--color-border-control)"
              strokeWidth="1.1"
              strokeDasharray="4 4"
              style={{ transition: 'ry 240ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
            <ellipse
              cx={stripGeometry.midX}
              cy={stripGeometry.midY}
              rx={PLOT_W / 2}
              ry={stripGeometry.visualRy * 0.6}
              fill={catMeta.hex}
              fillOpacity="0.14"
              stroke={catMeta.hex}
              strokeWidth="0.9"
              strokeOpacity="0.45"
              style={{
                transition:
                  'ry 240ms cubic-bezier(0.22, 1, 0.36, 1), fill 220ms ease, stroke 220ms ease',
              }}
            />
          </g>

          {/* Direct Line-of-Sight ray */}
          <line
            x1={X_START}
            y1={stripGeometry.txAntY}
            x2={X_END}
            y2={stripGeometry.rxAntY}
            stroke="var(--color-accent)"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />

          <MiniTowerIcon
            x={X_START}
            groundY={stripGeometry.txGroundY}
            topY={stripGeometry.txAntY}
            color="var(--color-accent)"
            label="Tx"
          />
          <MiniTowerIcon
            x={X_END}
            groundY={stripGeometry.rxGroundY}
            topY={stripGeometry.rxAntY}
            color="var(--color-status-success-ink)"
            label="Rx"
          />

          <text
            x={SVG_W / 2}
            y={SVG_H - 6}
            textAnchor="middle"
            fill="var(--color-ink-muted)"
            fontSize="10.5"
            fontFamily="var(--font-sans)"
            paintOrder="stroke"
            stroke="var(--color-surface-subtle)"
            strokeWidth="3"
          >
            {hasRealTerrain
              ? `F1 ${meterFormatter.format(stripGeometry.midFresnelM)} m · Open-Meteo`
              : `F1 ${meterFormatter.format(stripGeometry.midFresnelM)} m · k = 4/3`}
          </text>
        </svg>
      </div>

      {/* Bottom Metric Strip: pure depth spacing, no vertical bar dividers */}
      <div className="flex flex-col gap-3 border-t border-black/[0.055] bg-white/45 px-5 py-3.5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.07] dark:bg-white/[0.02]">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1.5">
          <p className="rf-num flex items-baseline gap-1.5">
            <span className="text-[16px] font-semibold tracking-tight text-ink sm:text-[17px]">
              {formatFsplDb(linkResult.fsplDb)} dB
            </span>
            <span className="font-sans text-xs text-ink-muted">FSPL</span>
          </p>

          <p className="rf-num flex items-baseline gap-1.5">
            <span
              className={`text-[16px] font-semibold tracking-tight sm:text-[17px] ${marginToneClass}`}
            >
              {formattedMargin} dB
            </span>
            <span className="font-sans text-xs text-ink-muted">
              Fade Margin
            </span>
          </p>

          <p className="rf-num flex items-baseline gap-1.5">
            <span className="text-[16px] font-semibold tracking-tight text-ink sm:text-[17px]">
              {dbFormatter.format(linkResult.snrDb)} dB
            </span>
            <span className="font-sans text-xs text-ink-muted">SNR</span>
          </p>
        </div>

        <Badge variant={losStatus.variant} dot mono className="self-start sm:self-auto">
          {formatDistanceKm(linkResult.distanceKm)} km · {losStatus.label}
        </Badge>
      </div>
    </section>
  );
}
