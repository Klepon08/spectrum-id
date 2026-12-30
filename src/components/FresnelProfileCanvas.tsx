import { ArrowUpDown, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { calculateHaversineKm } from '../lib/geoApi';
import {
  DEFAULT_K_FACTOR,
  calculateEarthBulgeMeters,
  calculateFresnelRadiusMeters,
  calculateKnifeEdgeDiffractionLossDb,
  formatDistanceKm,
  formatFrequency,
  formatFsplDb,
  optimizeTowerHeights,
} from '../lib/rfMath';
import type {
  GeoApiStatus,
  GeoPoint,
  LinkBudgetInput,
  ManualObstacle,
  TerrainSample,
} from '../types/spectrum';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { KpiMetric } from './ui/KpiMetric';

export interface FresnelProfileCanvasProps {
  txPoint: GeoPoint;
  rxPoint: GeoPoint;
  bandId: string;
  freqMHz: number;
  txTowerHeightM: number;
  rxTowerHeightM: number;
  terrainProfile: readonly TerrainSample[];
  obstacles: readonly ManualObstacle[];
  geoStatus: GeoApiStatus;
  onTowerHeightsChange: (txHeightM: number, rxHeightM: number) => void;
  onObstaclesChange: (obstacles: ManualObstacle[]) => void;
}

const MAX_OBSTACLES = 3;
const SVG_W = 860;
const SVG_H = 316;
const PAD_LEFT = 56;
const PAD_RIGHT = 26;
const PAD_TOP = 26;
const PAD_BOTTOM = 44;
const PLOT_W = SVG_W - PAD_LEFT - PAD_RIGHT;
const PLOT_H = SVG_H - PAD_TOP - PAD_BOTTOM;

const meterFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const pctFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function interpolateElevation(
  distanceKm: number,
  totalDistanceKm: number,
  samples: readonly TerrainSample[],
): number {
  if (samples.length === 0) {
    return 0;
  }
  if (distanceKm <= samples[0].distanceKm) {
    return samples[0].groundElevationM;
  }
  const last = samples[samples.length - 1];
  if (distanceKm >= last.distanceKm) {
    return last.groundElevationM;
  }
  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1];
    const curr = samples[i];
    if (distanceKm <= curr.distanceKm) {
      const span = curr.distanceKm - prev.distanceKm;
      if (span <= 0) {
        return curr.groundElevationM;
      }
      const ratio = (distanceKm - prev.distanceKm) / span;
      return (
        prev.groundElevationM +
        (curr.groundElevationM - prev.groundElevationM) * ratio
      );
    }
  }
  return totalDistanceKm > 0 ? last.groundElevationM : samples[0].groundElevationM;
}

function buildFallbackSamples(
  txPoint: GeoPoint,
  rxPoint: GeoPoint,
  distanceKm: number,
): TerrainSample[] {
  const count = 25;
  const txElev = txPoint.elevationM ?? 0;
  const rxElev = rxPoint.elevationM ?? txElev;
  const items: TerrainSample[] = [];
  for (let i = 0; i < count; i += 1) {
    const ratio = i / (count - 1);
    items.push({
      distanceKm: distanceKm * ratio,
      lat: txPoint.lat + (rxPoint.lat - txPoint.lat) * ratio,
      lon: txPoint.lon + (rxPoint.lon - txPoint.lon) * ratio,
      groundElevationM: txElev + (rxElev - txElev) * ratio,
    });
  }
  return items;
}

export function FresnelProfileCanvas({
  txPoint,
  rxPoint,
  bandId,
  freqMHz,
  txTowerHeightM,
  rxTowerHeightM,
  terrainProfile,
  obstacles,
  geoStatus,
  onTowerHeightsChange,
  onObstaclesChange,
}: FresnelProfileCanvasProps) {
  const [optimizerNote, setOptimizerNote] = useState<string | null>(null);
  const [obstacleError, setObstacleError] = useState<string | null>(null);
  const [obsDrafts, setObsDrafts] = useState<Record<string, string>>({});

  const distanceKm = useMemo(
    () => calculateHaversineKm(txPoint, rxPoint),
    [txPoint, rxPoint],
  );

  const analysis = useMemo(() => {
    const safeDist = Math.max(0, distanceKm);
    const safeFreq = Math.max(1, freqMHz);
    const sorted = (
      terrainProfile.length >= 2
        ? terrainProfile.slice().sort((a, b) => a.distanceKm - b.distanceKm)
        : buildFallbackSamples(txPoint, rxPoint, Math.max(safeDist, 0.1))
    );

    const txGroundM = sorted[0]?.groundElevationM ?? 0;
    const rxGroundM = sorted[sorted.length - 1]?.groundElevationM ?? 0;
    const txAntM = txGroundM + Math.max(0, txTowerHeightM);
    const rxAntM = rxGroundM + Math.max(0, rxTowerHeightM);

    const sampledPoints = sorted.map((sample) => {
      const d1 = Math.max(0, Math.min(safeDist, sample.distanceKm));
      const d2 = Math.max(0, safeDist - d1);
      const bulgeM = calculateEarthBulgeMeters(d1, d2, DEFAULT_K_FACTOR);
      const effGroundM = sample.groundElevationM + bulgeM;
      const losM =
        safeDist > 0 ? txAntM + ((rxAntM - txAntM) * d1) / safeDist : txAntM;
      const f1M = calculateFresnelRadiusMeters(safeFreq, d1, d2);
      return {
        d1,
        rawGroundM: sample.groundElevationM,
        bulgeM,
        effGroundM,
        losM,
        f1M,
        f1UpperM: losM + f1M,
        f1LowerM: losM - f1M,
        f60UpperM: losM + 0.6 * f1M,
        f60LowerM: losM - 0.6 * f1M,
      };
    });

    const renderedObstacles = obstacles
      .filter(
        (obs) =>
          Number.isFinite(obs.distanceKm) &&
          Number.isFinite(obs.heightM) &&
          obs.distanceKm > 0 &&
          obs.distanceKm < safeDist &&
          obs.heightM >= 0,
      )
      .map((obs) => {
        const d1 = obs.distanceKm;
        const d2 = Math.max(0, safeDist - d1);
        const groundM = interpolateElevation(d1, safeDist, sorted);
        const bulgeM = calculateEarthBulgeMeters(d1, d2, DEFAULT_K_FACTOR);
        const baseM = groundM + bulgeM;
        const topM = baseM + obs.heightM;
        const losM =
          safeDist > 0 ? txAntM + ((rxAntM - txAntM) * d1) / safeDist : txAntM;
        const f1M = calculateFresnelRadiusMeters(safeFreq, d1, d2);
        const clearanceM = losM - topM;
        const clearancePct = f1M > 0 ? (clearanceM / f1M) * 100 : 100;
        return {
          ...obs,
          baseM,
          topM,
          losM,
          f1M,
          clearanceM,
          clearancePct,
        };
      });

    let worstClearancePct = Number.POSITIVE_INFINITY;
    let worstClearanceM = 0;
    let worstDistanceKm = safeDist / 2;
    let worstTopM = 0;
    let worstLosM = txAntM;
    let maxVParam = Number.NEGATIVE_INFINITY;

    for (const pt of sampledPoints) {
      if (pt.d1 <= 0 || pt.d1 >= safeDist || pt.f1M <= 0) {
        continue;
      }
      const clearanceM = pt.losM - pt.effGroundM;
      const pct = (clearanceM / pt.f1M) * 100;
      const vParam = (Math.SQRT2 * (pt.effGroundM - pt.losM)) / pt.f1M;
      if (pct < worstClearancePct) {
        worstClearancePct = pct;
        worstClearanceM = clearanceM;
        worstDistanceKm = pt.d1;
        worstTopM = pt.effGroundM;
        worstLosM = pt.losM;
      }
      if (vParam > maxVParam) {
        maxVParam = vParam;
      }
    }

    for (const obs of renderedObstacles) {
      if (obs.f1M <= 0) {
        continue;
      }
      const vParam = (Math.SQRT2 * (obs.topM - obs.losM)) / obs.f1M;
      if (obs.clearancePct < worstClearancePct) {
        worstClearancePct = obs.clearancePct;
        worstClearanceM = obs.clearanceM;
        worstDistanceKm = obs.distanceKm;
        worstTopM = obs.topM;
        worstLosM = obs.losM;
      }
      if (vParam > maxVParam) {
        maxVParam = vParam;
      }
    }

    if (!Number.isFinite(worstClearancePct)) {
      worstClearancePct = 100;
      worstClearanceM = 0;
      worstDistanceKm = safeDist / 2;
    }

    const maxFresnelM = calculateFresnelRadiusMeters(
      safeFreq,
      safeDist / 2,
      safeDist / 2,
    );
    const diffractionLossDb = calculateKnifeEdgeDiffractionLossDb(maxVParam);

    let minY = Math.min(txGroundM, rxGroundM);
    let maxY = Math.max(txAntM, rxAntM);

    for (const pt of sampledPoints) {
      minY = Math.min(minY, pt.rawGroundM, pt.effGroundM, pt.f1LowerM);
      maxY = Math.max(maxY, pt.effGroundM, pt.f1UpperM);
    }
    for (const obs of renderedObstacles) {
      maxY = Math.max(maxY, obs.topM);
    }

    const rawSpan = Math.max(20, maxY - minY);
    const yMin = Math.floor((minY - rawSpan * 0.1) / 10) * 10;
    const yMax = Math.ceil((maxY + rawSpan * 0.12) / 10) * 10;

    return {
      safeDist,
      txGroundM,
      rxGroundM,
      txAntM,
      rxAntM,
      sampledPoints,
      renderedObstacles,
      worstClearancePct,
      worstClearanceM,
      worstDistanceKm,
      worstTopM,
      worstLosM,
      maxFresnelM,
      diffractionLossDb,
      yMin,
      yMax: Math.max(yMin + 20, yMax),
    };
  }, [
    distanceKm,
    freqMHz,
    obstacles,
    rxPoint,
    rxTowerHeightM,
    terrainProfile,
    txPoint,
    txTowerHeightM,
  ]);

  const toX = (distKm: number): number =>
    analysis.safeDist > 0
      ? PAD_LEFT + (distKm / analysis.safeDist) * PLOT_W
      : PAD_LEFT;

  const toY = (elevM: number): number => {
    const ratio = (elevM - analysis.yMin) / (analysis.yMax - analysis.yMin);
    return PAD_TOP + PLOT_H - ratio * PLOT_H;
  };

  const plotBottomY = PAD_TOP + PLOT_H;

  const buildClosedPath = (
    upperY: (p: (typeof analysis.sampledPoints)[number]) => number,
    lowerY: (p: (typeof analysis.sampledPoints)[number]) => number,
  ): string => {
    const pts = analysis.sampledPoints;
    if (pts.length === 0) {
      return '';
    }
    const top = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.d1).toFixed(1)} ${toY(upperY(p)).toFixed(1)}`)
      .join(' ');
    const bottom = pts
      .slice()
      .reverse()
      .map((p) => `L ${toX(p.d1).toFixed(1)} ${toY(lowerY(p)).toFixed(1)}`)
      .join(' ');
    return `${top} ${bottom} Z`;
  };

  const groundFillPath = useMemo(() => {
    const pts = analysis.sampledPoints;
    if (pts.length === 0) {
      return '';
    }
    const top = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.d1).toFixed(1)} ${toY(p.effGroundM).toFixed(1)}`)
      .join(' ');
    return `${top} L ${(PAD_LEFT + PLOT_W).toFixed(1)} ${plotBottomY} L ${PAD_LEFT} ${plotBottomY} Z`;
  }, [analysis.sampledPoints, analysis.safeDist, analysis.yMin, analysis.yMax]);

  const groundStrokePath = analysis.sampledPoints
    .map(
      (p, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${toX(p.d1).toFixed(1)} ${toY(p.effGroundM).toFixed(1)}`,
    )
    .join(' ');

  const rawGroundPath = analysis.sampledPoints
    .map(
      (p, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${toX(p.d1).toFixed(1)} ${toY(p.rawGroundM).toFixed(1)}`,
    )
    .join(' ');

  const fresnel100Path = buildClosedPath(
    (p) => p.f1UpperM,
    (p) => p.f1LowerM,
  );
  const fresnel60Path = buildClosedPath(
    (p) => p.f60UpperM,
    (p) => p.f60LowerM,
  );

  const clearanceStatus =
    analysis.worstClearancePct >= 60
      ? {
          label: 'Aman (>= 60%)',
          variant: 'success' as const,
          stroke: 'var(--color-status-success-ink)',
          fill: '#059669',
        }
      : analysis.worstClearancePct >= 0
        ? {
            label: 'Parsial (0-59%)',
            variant: 'warning' as const,
            stroke: 'var(--color-status-warning-ink)',
            fill: '#d97706',
          }
        : {
            label: 'Terhalang (< 0%)',
            variant: 'danger' as const,
            stroke: 'var(--color-status-danger-ink)',
            fill: '#dc2626',
          };

  const yTicks = useMemo(() => {
    const count = 4;
    const ticks: number[] = [];
    for (let i = 0; i <= count; i += 1) {
      ticks.push(analysis.yMin + ((analysis.yMax - analysis.yMin) * i) / count);
    }
    return ticks;
  }, [analysis.yMin, analysis.yMax]);

  const xTicks = useMemo(() => {
    const count = 5;
    const ticks: number[] = [];
    for (let i = 0; i <= count; i += 1) {
      ticks.push((analysis.safeDist * i) / count);
    }
    return ticks;
  }, [analysis.safeDist]);

  const handleAutoOptimize = () => {
    if (analysis.safeDist <= 0 || freqMHz <= 0) {
      setOptimizerNote('Jarak lintasan atau frekuensi belum valid.');
      return;
    }

    const input: LinkBudgetInput = {
      txPoint,
      rxPoint,
      bandId,
      freqMHz,
      txPowerDbm: 20,
      txAntennaGainDbi: 0,
      rxAntennaGainDbi: 0,
      txCableLossDb: 0,
      rxCableLossDb: 0,
      bandwidthMHz: 20,
      rxSensitivityDbm: -80,
      txTowerHeightM,
      rxTowerHeightM,
      rainRateMmHr: 0,
      kFactor: DEFAULT_K_FACTOR,
    };

    const opt = optimizeTowerHeights(input, terrainProfile, obstacles);
    onTowerHeightsChange(opt.txTowerHeightM, opt.rxTowerHeightM);
    setOptimizerNote(opt.notes);
  };

  const handleAddObstacle = () => {
    if (obstacles.length >= MAX_OBSTACLES) {
      return;
    }
    const defaultDist =
      analysis.safeDist > 0
        ? Number((analysis.safeDist * (0.25 + obstacles.length * 0.25)).toFixed(2))
        : 1;
    const safeDist = Math.max(
      0.1,
      Math.min(Math.max(0.2, analysis.safeDist - 0.1), defaultDist),
    );
    const next: ManualObstacle = {
      id: `obs-${Date.now()}-${obstacles.length}`,
      name:
        obstacles.length === 0
          ? 'Gedung'
          : obstacles.length === 1
            ? 'Pohon'
            : 'Menara',
      distanceKm: safeDist,
      heightM: 18,
    };
    setObstacleError(null);
    onObstaclesChange([...obstacles, next]);
  };

  const handleUpdateObstacle = (
    id: string,
    patch: Partial<ManualObstacle>,
  ) => {
    if (patch.distanceKm !== undefined) {
      if (
        !Number.isFinite(patch.distanceKm) ||
        patch.distanceKm <= 0 ||
        (analysis.safeDist > 0 && patch.distanceKm >= analysis.safeDist)
      ) {
        setObstacleError(
          `Jarak penghalang harus berada di antara 0,1 dan ${formatDistanceKm(Math.max(0.1, analysis.safeDist - 0.1))} km.`,
        );
        return;
      }
    }
    if (patch.heightM !== undefined) {
      if (!Number.isFinite(patch.heightM) || patch.heightM < 0) {
        setObstacleError('Tinggi penghalang harus bernilai >= 0 meter.');
        return;
      }
    }
    setObstacleError(null);
    onObstaclesChange(
      obstacles.map((obs) => (obs.id === id ? { ...obs, ...patch } : obs)),
    );
  };

  const handleRemoveObstacle = (id: string) => {
    setObstacleError(null);
    setObsDrafts((prev) => {
      const next = { ...prev };
      delete next[`dist:${id}`];
      delete next[`height:${id}`];
      return next;
    });
    onObstaclesChange(obstacles.filter((obs) => obs.id !== id));
  };

  const handleObstacleNumberDraft = (
    id: string,
    field: 'distanceKm' | 'heightM',
    raw: string,
  ) => {
    const key = field === 'distanceKm' ? `dist:${id}` : `height:${id}`;
    setObsDrafts((prev) => ({ ...prev, [key]: raw }));
    const trimmed = raw.trim().replace(',', '.');
    if (trimmed.length === 0) {
      setObstacleError(null);
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      return;
    }
    handleUpdateObstacle(id, { [field]: parsed });
  };

  const clearObstacleDraft = (id: string, field: 'distanceKm' | 'heightM') => {
    const key = field === 'distanceKm' ? `dist:${id}` : `height:${id}`;
    setObsDrafts((prev) => {
      if (!(key in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleTowerInput = (side: 'tx' | 'rx', raw: string) => {
    const parsed = Number(raw.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 300) {
      return;
    }
    setOptimizerNote(null);
    if (side === 'tx') {
      onTowerHeightsChange(parsed, rxTowerHeightM);
    } else {
      onTowerHeightsChange(txTowerHeightM, parsed);
    }
  };

  return (
    <section
      aria-labelledby="fresnel-canvas-heading"
      className="surface-card overflow-hidden rounded-2xl"
    >
      {/* Header + Auto-Optimize CTA */}
      <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="fresnel-canvas-heading"
              className="text-base font-semibold tracking-tight text-ink"
            >
              Profil Elevasi Tanah &amp; Zona Fresnel
            </h2>
            <Badge variant={clearanceStatus.variant} dot>
              {clearanceStatus.label}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">
            <span className="rf-num font-medium text-ink">
              {formatFrequency(freqMHz)}
            </span>{' '}
            · Jarak{' '}
            <span className="rf-num font-medium text-ink">
              {formatDistanceKm(analysis.safeDist)} km
            </span>{' '}
            · k = 4/3 ·{' '}
            {geoStatus === 'loading'
              ? 'Memperbarui elevasi...'
              : geoStatus === 'live'
                ? `${terrainProfile.length} sampel Open-Meteo`
                : 'Mode datar / offline'}
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={handleAutoOptimize}
          aria-label="Optimalkan tinggi menara Tx dan Rx agar 60 persen Zona Fresnel bebas hambatan"
        >
          <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Auto-Optimize Tinggi Menara</span>
        </Button>
      </div>

      {/* Optimizer feedback banner */}
      {optimizerNote && (
        <div
          role="status"
          className="border-b border-border bg-accent-soft/75 px-4 py-2 text-xs text-accent-ink sm:px-5"
        >
          {optimizerNote}
        </div>
      )}

      {/* Responsive SVG Elevation & Fresnel Profile */}
      <p className="bg-white/25 px-4 pt-2.5 text-[11px] text-ink-muted md:hidden dark:bg-black/15">
        Geser horizontal untuk melihat profil lintasan penuh.
      </p>
      <div
        role="region"
        aria-label="Grafik profil elevasi tanah dan Zona Fresnel, geser horizontal di layar kecil"
        tabIndex={0}
        className="overflow-x-auto bg-white/25 px-2 pt-2.5 pb-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent sm:px-4 dark:bg-black/15"
      >
        <div className="min-w-[600px]">
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="h-[270px] w-full sm:h-[310px]"
            role="img"
            aria-label={`Profil elevasi tanah dan Zona Fresnel ke-1 jarak ${formatDistanceKm(analysis.safeDist)} km, clearance terburuk ${pctFormatter.format(analysis.worstClearancePct)} persen`}
          >
            {/* Gridlines & Y-Axis Labels (mdpl) */}
            {yTicks.map((val, idx) => {
              const y = toY(val);
              return (
                <g key={idx}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={PAD_LEFT + PLOT_W}
                    y2={y}
                    stroke="var(--color-chart-grid)"
                    strokeWidth="1"
                    strokeDasharray={idx === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={PAD_LEFT - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--color-chart-tick)"
                    fontSize="10.5"
                    fontFamily="var(--font-mono)"
                  >
                    {Math.round(val)} m
                  </text>
                </g>
              );
            })}

            {/* X-Axis Labels (km) */}
            {xTicks.map((val, idx) => {
              const x = toX(val);
              return (
                <g key={idx}>
                  <line
                    x1={x}
                    y1={PAD_TOP}
                    x2={x}
                    y2={plotBottomY}
                    stroke="var(--color-chart-grid)"
                    strokeWidth="1"
                    opacity="0.55"
                  />
                  <text
                    x={x}
                    y={plotBottomY + 18}
                    textAnchor={
                      idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle'
                    }
                    fill="var(--color-chart-tick)"
                    fontSize="10.5"
                    fontFamily="var(--font-mono)"
                  >
                    {formatDistanceKm(val)} km
                  </text>
                </g>
              );
            })}

            {/* 100% 1st Fresnel Zone Envelope */}
            {fresnel100Path && (
              <path
                d={fresnel100Path}
                fill={clearanceStatus.fill}
                fillOpacity="0.07"
                stroke={clearanceStatus.stroke}
                strokeWidth="1.2"
                strokeDasharray="5 4"
                strokeOpacity="0.72"
              />
            )}

            {/* 60% 1st Fresnel Zone Safe Area */}
            {fresnel60Path && (
              <path
                d={fresnel60Path}
                fill={clearanceStatus.fill}
                fillOpacity="0.18"
                stroke={clearanceStatus.stroke}
                strokeWidth="1"
                strokeOpacity="0.55"
              />
            )}

            {/* Uncurved raw terrain dashed baseline */}
            <path
              d={rawGroundPath}
              fill="none"
              stroke="var(--color-ink-muted)"
              strokeWidth="1"
              strokeDasharray="2 4"
              opacity="0.45"
            />

            {/* Effective Ground Profile (with k=4/3 earth bulge) */}
            <path
              d={groundFillPath}
              fill="var(--color-border-control)"
              fillOpacity="0.22"
            />
            <path
              d={groundStrokePath}
              fill="none"
              stroke="var(--color-ink-muted)"
              strokeWidth="1.8"
            />

            {/* Manual Obstacles */}
            {analysis.renderedObstacles.map((obs) => {
              const x = toX(obs.distanceKm);
              const yBase = toY(obs.baseM);
              const yTop = toY(obs.topM);
              const h = Math.max(2, yBase - yTop);
              const obsColor =
                obs.clearancePct < 0
                  ? 'var(--color-status-danger-ink)'
                  : obs.clearancePct < 60
                    ? 'var(--color-status-warning-ink)'
                    : 'var(--color-ink-muted)';
              return (
                <g key={obs.id}>
                  <rect
                    x={x - 5}
                    y={yTop}
                    width="10"
                    height={h}
                    rx="2"
                    fill={obsColor}
                    fillOpacity="0.88"
                  />
                  <text
                    x={x}
                    y={Math.max(PAD_TOP + 10, yTop - 6)}
                    textAnchor="middle"
                    fill="var(--color-ink)"
                    fontSize="10.5"
                    fontWeight="600"
                    fontFamily="var(--font-sans)"
                    paintOrder="stroke"
                    stroke="var(--color-surface)"
                    strokeWidth="3.5"
                  >
                    {obs.name} ({obs.heightM} m)
                  </text>
                </g>
              );
            })}

            {/* Direct Line-of-Sight Ray */}
            <line
              x1={toX(0)}
              y1={toY(analysis.txAntM)}
              x2={toX(analysis.safeDist)}
              y2={toY(analysis.rxAntM)}
              stroke="var(--color-accent)"
              strokeWidth="2.2"
            />

            {/* Worst Clearance Marker */}
            {analysis.safeDist > 0 && (
              <g>
                <line
                  x1={toX(analysis.worstDistanceKm)}
                  y1={toY(analysis.worstLosM)}
                  x2={toX(analysis.worstDistanceKm)}
                  y2={toY(analysis.worstTopM)}
                  stroke={clearanceStatus.stroke}
                  strokeWidth="1.6"
                  strokeDasharray="3 2"
                />
                <circle
                  cx={toX(analysis.worstDistanceKm)}
                  cy={toY(analysis.worstTopM)}
                  r="4"
                  fill={clearanceStatus.stroke}
                  stroke="var(--color-surface)"
                  strokeWidth="1.5"
                />
              </g>
            )}

            {/* Tx & Rx Towers */}
            {(() => {
              const txX = toX(0);
              const txAntY = toY(analysis.txAntM);
              const txBadgeY = Math.max(4, txAntY - 24);
              const txLabel = `Tx ${Math.round(txTowerHeightM)}m`;
              const txBadgeW = Math.max(54, txLabel.length * 6.8 + 10);
              return (
                <g>
                  <line
                    x1={txX}
                    y1={toY(analysis.txGroundM)}
                    x2={txX}
                    y2={txAntY}
                    stroke="var(--color-accent)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={txX}
                    cy={txAntY}
                    r="4.5"
                    fill="var(--color-accent)"
                    stroke="var(--color-surface)"
                    strokeWidth="1.5"
                  />
                  <rect
                    x={txX + 6}
                    y={txBadgeY}
                    width={txBadgeW}
                    height={17}
                    rx={4}
                    fill="var(--color-surface)"
                    stroke="var(--color-accent)"
                    strokeWidth="1"
                    fillOpacity="0.96"
                  />
                  <text
                    x={txX + 6 + txBadgeW / 2}
                    y={txBadgeY + 12}
                    textAnchor="middle"
                    fill="var(--color-ink)"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="var(--font-mono)"
                  >
                    {txLabel}
                  </text>
                </g>
              );
            })()}

            {(() => {
              const rxX = toX(analysis.safeDist);
              const rxAntY = toY(analysis.rxAntM);
              const rxBadgeY = Math.max(4, rxAntY - 24);
              const rxLabel = `Rx ${Math.round(rxTowerHeightM)}m`;
              const rxBadgeW = Math.max(54, rxLabel.length * 6.8 + 10);
              return (
                <g>
                  <line
                    x1={rxX}
                    y1={toY(analysis.rxGroundM)}
                    x2={rxX}
                    y2={rxAntY}
                    stroke="var(--color-status-success-ink)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={rxX}
                    cy={rxAntY}
                    r="4.5"
                    fill="var(--color-status-success-ink)"
                    stroke="var(--color-surface)"
                    strokeWidth="1.5"
                  />
                  <rect
                    x={rxX - 6 - rxBadgeW}
                    y={rxBadgeY}
                    width={rxBadgeW}
                    height={17}
                    rx={4}
                    fill="var(--color-surface)"
                    stroke="var(--color-status-success-ink)"
                    strokeWidth="1"
                    fillOpacity="0.96"
                  />
                  <text
                    x={rxX - 6 - rxBadgeW / 2}
                    y={rxBadgeY + 12}
                    textAnchor="middle"
                    fill="var(--color-ink)"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="var(--font-mono)"
                  >
                    {rxLabel}
                  </text>
                </g>
              );
            })()}

            {/* Legend strip inside SVG bottom */}
            <text
              x={PAD_LEFT + PLOT_W / 2}
              y={SVG_H - 6}
              textAnchor="middle"
              fill="var(--color-ink-muted)"
              fontSize="10.5"
              fontFamily="var(--font-sans)"
            >
              Garis biru: LoS | Area berwarna: 60% Fresnel | Putus-putus luar:
              100% Fresnel | Titik kritis: {formatDistanceKm(analysis.worstDistanceKm)} km
            </text>
          </svg>
        </div>
      </div>

      {/* Telemetry Readouts */}
      <div className="grid grid-cols-2 divide-x divide-y divide-border border-t border-border sm:grid-cols-4 sm:divide-y-0">
        <div className="px-4 py-3 sm:px-5">
          <KpiMetric
            variant="plain"
            label="Clearance Terburuk"
            value={pctFormatter.format(analysis.worstClearancePct)}
            unit="%"
            tone={
              analysis.worstClearancePct >= 60
                ? 'success'
                : analysis.worstClearancePct >= 0
                  ? 'warning'
                  : 'danger'
            }
            sublabel={`${meterFormatter.format(analysis.worstClearanceM)} m @ ${formatDistanceKm(analysis.worstDistanceKm)} km`}
          />
        </div>
        <div className="px-4 py-3 sm:px-5">
          <KpiMetric
            variant="plain"
            label="Radius Fresnel Maks (F1)"
            value={meterFormatter.format(analysis.maxFresnelM)}
            unit="m"
            sublabel={`60%: ${meterFormatter.format(analysis.maxFresnelM * 0.6)} m`}
          />
        </div>
        <div className="px-4 py-3 sm:px-5">
          <KpiMetric
            variant="plain"
            label="Diffraction Loss"
            value={formatFsplDb(analysis.diffractionLossDb)}
            unit="dB"
            tone={analysis.diffractionLossDb > 0 ? 'warning' : 'success'}
            sublabel="Aproksimasi ITU-R P.526"
          />
        </div>
        <div className="px-4 py-3 sm:px-5">
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label
                htmlFor="fresnel-tx-height"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Menara Tx (m)
              </label>
              <input
                id="fresnel-tx-height"
                type="number"
                min={0}
                max={300}
                step={1}
                value={txTowerHeightM}
                onChange={(event) => handleTowerInput('tx', event.target.value)}
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-2.5 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[34px] sm:text-xs"
              />
            </div>
            <div className="min-w-0">
              <label
                htmlFor="fresnel-rx-height"
                className="mb-1 block text-[11px] font-medium text-ink-muted"
              >
                Menara Rx (m)
              </label>
              <input
                id="fresnel-rx-height"
                type="number"
                min={0}
                max={300}
                step={1}
                value={rxTowerHeightM}
                onChange={(event) => handleTowerInput('rx', event.target.value)}
                className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle px-2.5 py-1.5 text-base font-medium text-ink focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[34px] sm:text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Manual Obstacles Editor (max 3 items) */}
      <div className="border-t border-black/[0.06] bg-white/30 px-4 py-4 sm:px-5 dark:border-white/[0.08] dark:bg-white/[0.025]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-ink">
            Penghalang Manual ({obstacles.length}/{MAX_OBSTACLES})
          </h3>
          <Button
            variant="secondary"
            size="sm"
            disabled={obstacles.length >= MAX_OBSTACLES}
            onClick={handleAddObstacle}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Penghalang</span>
          </Button>
        </div>

        {obstacleError && (
          <p
            role="alert"
            className="mt-2 text-xs font-medium text-status-danger-ink"
          >
            {obstacleError}
          </p>
        )}

        {obstacles.length === 0 ? (
          <p className="mt-2.5 text-xs text-ink-muted">
            Belum ada penghalang manual.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-border border-y border-border">
            {obstacles.map((obs, index) => (
              <div
                key={obs.id}
                className="grid grid-cols-1 gap-2 py-2.5 sm:grid-cols-[minmax(0,1fr)_120px_120px_auto] sm:items-end"
              >
                <div className="min-w-0">
                  <label
                    htmlFor={`obs-name-${obs.id}`}
                    className="mb-1 block text-[11px] font-medium text-ink-muted"
                  >
                    Nama Penghalang {index + 1}
                  </label>
                  <input
                    id={`obs-name-${obs.id}`}
                    type="text"
                    value={obs.name}
                    onChange={(event) =>
                      handleUpdateObstacle(obs.id, { name: event.target.value })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-border-control bg-surface px-2.5 py-1.5 text-base text-ink focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[34px] sm:text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor={`obs-dist-${obs.id}`}
                    className="mb-1 block text-[11px] font-medium text-ink-muted"
                  >
                    Jarak (km)
                  </label>
                  <input
                    id={`obs-dist-${obs.id}`}
                    type="number"
                    min={0.1}
                    max={Math.max(0.2, Number((analysis.safeDist - 0.1).toFixed(2)))}
                    step={0.1}
                    value={obsDrafts[`dist:${obs.id}`] ?? String(obs.distanceKm)}
                    onChange={(event) =>
                      handleObstacleNumberDraft(
                        obs.id,
                        'distanceKm',
                        event.target.value,
                      )
                    }
                    onBlur={() => clearObstacleDraft(obs.id, 'distanceKm')}
                    className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface px-2.5 py-1.5 text-base text-ink focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[34px] sm:text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor={`obs-height-${obs.id}`}
                    className="mb-1 block text-[11px] font-medium text-ink-muted"
                  >
                    Tinggi (m)
                  </label>
                  <input
                    id={`obs-height-${obs.id}`}
                    type="number"
                    min={0}
                    max={250}
                    step={1}
                    value={obsDrafts[`height:${obs.id}`] ?? String(obs.heightM)}
                    onChange={(event) =>
                      handleObstacleNumberDraft(
                        obs.id,
                        'heightM',
                        event.target.value,
                      )
                    }
                    onBlur={() => clearObstacleDraft(obs.id, 'heightM')}
                    className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface px-2.5 py-1.5 text-base text-ink focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[34px] sm:text-xs"
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemoveObstacle(obs.id)}
                  aria-label={`Hapus penghalang ${obs.name}`}
                  className="text-status-danger-ink hover:bg-red-500/10"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span className="sm:sr-only">Hapus</span>
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
