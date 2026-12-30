import L from 'leaflet';
import { WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ResolvedTheme } from '../hooks/useTheme';
import type { GeoPoint } from '../types/spectrum';

export interface MiniLinkMapPreviewProps {
  txPoint: GeoPoint;
  rxPoint: GeoPoint;
  resolvedTheme: ResolvedTheme;
}

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getShortLabel(point: GeoPoint, fallback: string): string {
  const base = (point.label ?? fallback).split(',')[0].trim();
  if (base.length <= 22) {
    return base;
  }
  return `${base.slice(0, 20).trim()}...`;
}

function createPreviewPinIcon(
  kind: 'tx' | 'rx',
  shortLabel: string,
  isDark: boolean,
  placeAbove: boolean,
): L.DivIcon {
  const isTx = kind === 'tx';
  const fill = isTx
    ? isDark
      ? '#0070e0'
      : '#0066cc'
    : '#047857';
  const prefix = isTx ? 'Tx' : 'Rx';
  const safeLabel = escapeHtml(`${prefix}: ${shortLabel}`);

  const labelStyle = placeAbove
    ? 'bottom:34px;left:50%;transform:translateX(-50%);'
    : 'top:34px;left:50%;transform:translateX(-50%);';

  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html:
      `<div style="position:relative;width:28px;height:28px;">` +
      `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${fill};color:#ffffff;border:2.5px solid #ffffff;box-shadow:0 3px 12px rgba(0,0,0,0.32);font-family:var(--font-mono);font-size:10px;font-weight:700;letter-spacing:-0.02em;">${prefix}</div>` +
      `<div class="map-mini-pill" style="position:absolute;${labelStyle}pointer-events:none;">${safeLabel}</div>` +
      `</div>`,
  });
}

export function MiniLinkMapPreview({
  txPoint,
  rxPoint,
  resolvedTheme,
}: MiniLinkMapPreviewProps) {
  const [tileOffline, setTileOffline] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const txMarkerRef = useRef<L.Marker | null>(null);
  const rxMarkerRef = useRef<L.Marker | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const tileErrorsRef = useRef(0);
  const tileLoadedRef = useRef(false);
  const safeFitRef = useRef<(() => void) | null>(null);

  const initialTxRef = useRef(txPoint);
  const initialRxRef = useRef(rxPoint);
  const initialThemeRef = useRef(resolvedTheme);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const tx = initialTxRef.current;
    const rx = initialRxRef.current;
    const isDark = initialThemeRef.current === 'dark';

    const map = L.map(container, {
      zoomControl: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      touchZoom: false,
      boxZoom: false,
      keyboard: false,
      dragging: false,
      attributionControl: true,
    });

    const tileLayer = L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 18,
    });

    tileLayer.on('tileload', () => {
      tileLoadedRef.current = true;
      tileErrorsRef.current = 0;
      setTileOffline(false);
    });

    tileLayer.on('tileerror', () => {
      tileErrorsRef.current += 1;
      if (!tileLoadedRef.current && tileErrorsRef.current >= 2) {
        setTileOffline(true);
      }
    });

    tileLayer.addTo(map);

    const txIsNorth = tx.lat >= rx.lat;
    const txMarker = L.marker([tx.lat, tx.lon], {
      icon: createPreviewPinIcon('tx', getShortLabel(tx, 'Tx'), isDark, txIsNorth),
      interactive: false,
    }).addTo(map);

    const rxMarker = L.marker([rx.lat, rx.lon], {
      icon: createPreviewPinIcon('rx', getShortLabel(rx, 'Rx'), isDark, !txIsNorth),
      interactive: false,
    }).addTo(map);

    const polyline = L.polyline(
      [
        [tx.lat, tx.lon],
        [rx.lat, rx.lon],
      ],
      {
        color: isDark ? '#0a84ff' : '#0066cc',
        weight: 3.5,
        opacity: 0.92,
      },
    ).addTo(map);

    const bounds = L.latLngBounds([tx.lat, tx.lon], [rx.lat, rx.lon]);
    map.fitBounds(bounds, {
      paddingTopLeft: [76, 54],
      paddingBottomRight: [76, 58],
      maxZoom: 13,
      animate: false,
    });

    mapRef.current = map;
    txMarkerRef.current = txMarker;
    rxMarkerRef.current = rxMarker;
    polylineRef.current = polyline;

    let resizeRafId: number | null = null;
    const safeResizeAndFit = () => {
      const activeMap = mapRef.current;
      if (
        !activeMap ||
        container.clientWidth <= 0 ||
        container.clientHeight <= 0
      ) {
        return;
      }
      try {
        activeMap.invalidateSize();
        const nextBounds = L.latLngBounds(
          [
            txMarkerRef.current?.getLatLng().lat ?? tx.lat,
            txMarkerRef.current?.getLatLng().lng ?? tx.lon,
          ],
          [
            rxMarkerRef.current?.getLatLng().lat ?? rx.lat,
            rxMarkerRef.current?.getLatLng().lng ?? rx.lon,
          ],
        );
        const padY = Math.min(44, Math.floor(container.clientHeight * 0.2));
        const padX = Math.min(64, Math.floor(container.clientWidth * 0.14));
        activeMap.fitBounds(nextBounds, {
          paddingTopLeft: [padX, padY],
          paddingBottomRight: [padX, padY],
          maxZoom: 13,
          animate: false,
        });
      } catch {
        /* Ignore transient Leaflet layout errors during unmount/tab switch. */
      }
    };

    const rafId = window.requestAnimationFrame(safeResizeAndFit);
    safeFitRef.current = safeResizeAndFit;

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (resizeRafId !== null) {
          window.cancelAnimationFrame(resizeRafId);
        }
        resizeRafId = window.requestAnimationFrame(() => {
          resizeRafId = null;
          safeResizeAndFit();
        });
      });
      resizeObserver.observe(container);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
      }
      resizeObserver?.disconnect();
      safeFitRef.current = null;
      map.remove();
      mapRef.current = null;
      txMarkerRef.current = null;
      rxMarkerRef.current = null;
      polylineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const isDark = resolvedTheme === 'dark';
    const txIsNorth = txPoint.lat >= rxPoint.lat;
    txMarkerRef.current?.setLatLng([txPoint.lat, txPoint.lon]);
    txMarkerRef.current?.setIcon(
      createPreviewPinIcon('tx', getShortLabel(txPoint, 'Tx'), isDark, txIsNorth),
    );
    rxMarkerRef.current?.setLatLng([rxPoint.lat, rxPoint.lon]);
    rxMarkerRef.current?.setIcon(
      createPreviewPinIcon('rx', getShortLabel(rxPoint, 'Rx'), isDark, !txIsNorth),
    );
    polylineRef.current?.setLatLngs([
      [txPoint.lat, txPoint.lon],
      [rxPoint.lat, rxPoint.lon],
    ]);
    polylineRef.current?.setStyle({
      color: isDark ? '#0a84ff' : '#0066cc',
    });

    safeFitRef.current?.();
  }, [
    txPoint.lat,
    txPoint.lon,
    txPoint.label,
    rxPoint.lat,
    rxPoint.lon,
    rxPoint.label,
    resolvedTheme,
  ]);

  return (
    <div className="relative isolate z-0 h-[200px] w-full overflow-hidden bg-[#e8eef4] sm:h-[224px] dark:bg-[#141820]">
      <div
        ref={containerRef}
        aria-label={`Peta pratinjau lintasan dari ${txPoint.label ?? 'Tx'} ke ${rxPoint.label ?? 'Rx'}`}
        className="h-full w-full"
      />
      {tileOffline && (
        <div
          role="status"
          className="pointer-events-none absolute top-2.5 left-2.5 z-[450] inline-flex items-center gap-1.5 rounded-full bg-amber-50/82 px-3 py-1 text-[11px] font-medium text-status-warning-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_4px_14px_-4px_rgba(217,119,6,0.34)] backdrop-blur-md dark:bg-[#2a1f0a]/80 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_14px_-4px_rgba(0,0,0,0.55)]"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Mode Offline: garis lintasan geodesik tetap aktif</span>
        </div>
      )}
    </div>
  );
}
