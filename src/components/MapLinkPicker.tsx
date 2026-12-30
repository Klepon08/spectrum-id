import L from 'leaflet';
import {
  ArrowLeftRight,
  LocateFixed,
  MapPin,
  Search,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ResolvedTheme } from '../hooks/useTheme';
import {
  calculateAzimuthDeg,
  calculateElevationAngleDeg,
  calculateHaversineKm,
  type LocationSearchResult,
  searchIndonesiaLocations,
} from '../lib/geoApi';
import type {
  GeoApiStatus,
  GeoPoint,
  TerrainSample,
} from '../types/spectrum';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { KpiMetric } from './ui/KpiMetric';
import {
  SegmentedControl,
  type SegmentedControlOption,
} from './ui/SegmentedControl';

export interface MapLinkPickerProps {
  txPoint: GeoPoint;
  rxPoint: GeoPoint;
  txTowerHeightM: number;
  rxTowerHeightM: number;
  terrainProfile: readonly TerrainSample[];
  geoStatus: GeoApiStatus;
  geoMessage: string;
  resolvedTheme?: ResolvedTheme;
  onTxChange: (point: GeoPoint) => void;
  onRxChange: (point: GeoPoint) => void;
  onSwapPoints: () => void;
}

type PinTarget = 'tx' | 'rx';

const PIN_TARGET_OPTIONS: readonly SegmentedControlOption<PinTarget>[] = [
  { value: 'tx', label: 'Pindahkan Tx' },
  { value: 'rx', label: 'Pindahkan Rx' },
];

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

const kmFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const degFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const coordFormatter = (value: number): string => value.toFixed(5);

function createEndpointIcon(kind: PinTarget, isDark: boolean): L.DivIcon {
  const isTx = kind === 'tx';
  const fill = isTx
    ? isDark
      ? '#0070e0'
      : '#0066cc'
    : '#047857';
  const label = isTx ? 'Tx' : 'Rx';

  return L.divIcon({
    className: '',
    iconSize: [42, 42],
    iconAnchor: [21, 21],
    html: `<div style="display:flex;align-items:center;justify-content:center;width:42px;height:42px;"><div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${fill};color:#ffffff;border:2.5px solid #ffffff;box-shadow:0 3px 12px rgba(0,0,0,0.3);font-family:var(--font-mono);font-size:11px;font-weight:700;letter-spacing:-0.02em;">${label}</div></div>`,
  });
}

function parseCoordinate(raw: string, min: number, max: number): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (normalized.length === 0) {
    return null;
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < min || num > max) {
    return null;
  }
  return num;
}

export function MapLinkPicker({
  txPoint,
  rxPoint,
  txTowerHeightM,
  rxTowerHeightM,
  terrainProfile,
  geoStatus,
  geoMessage,
  resolvedTheme = 'light',
  onTxChange,
  onRxChange,
  onSwapPoints,
}: MapLinkPickerProps) {
  const isDark = resolvedTheme === 'dark';
  const [tileOffline, setTileOffline] = useState(false);
  const [pinTarget, setPinTarget] = useState<PinTarget>('tx');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationSearchResult[]>(
    [],
  );
  const [searchStatus, setSearchStatus] = useState<
    'idle' | 'loading' | 'ready' | 'offline'
  >('idle');
  const [searchMessage, setSearchMessage] = useState('');

  const [txLatInput, setTxLatInput] = useState(() => coordFormatter(txPoint.lat));
  const [txLonInput, setTxLonInput] = useState(() => coordFormatter(txPoint.lon));
  const [rxLatInput, setRxLatInput] = useState(() => coordFormatter(rxPoint.lat));
  const [rxLonInput, setRxLonInput] = useState(() => coordFormatter(rxPoint.lon));
  const [coordError, setCoordError] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const txMarkerRef = useRef<L.Marker | null>(null);
  const rxMarkerRef = useRef<L.Marker | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);

  const pinTargetRef = useRef<PinTarget>(pinTarget);
  const txPointRef = useRef<GeoPoint>(txPoint);
  const rxPointRef = useRef<GeoPoint>(rxPoint);
  const isDarkRef = useRef<boolean>(isDark);
  const tileErrorsRef = useRef(0);
  const tileLoadedRef = useRef(false);
  const onTxChangeRef = useRef(onTxChange);
  const onRxChangeRef = useRef(onRxChange);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    pinTargetRef.current = pinTarget;
  }, [pinTarget]);

  useEffect(() => {
    txPointRef.current = txPoint;
    setTxLatInput(coordFormatter(txPoint.lat));
    setTxLonInput(coordFormatter(txPoint.lon));
  }, [txPoint]);

  useEffect(() => {
    rxPointRef.current = rxPoint;
    setRxLatInput(coordFormatter(rxPoint.lat));
    setRxLonInput(coordFormatter(rxPoint.lon));
  }, [rxPoint]);

  useEffect(() => {
    onTxChangeRef.current = onTxChange;
    onRxChangeRef.current = onRxChange;
  }, [onTxChange, onRxChange]);

  // Initialize Leaflet map once with StrictMode-safe cleanup.
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) {
      return;
    }

    const initialTx = txPointRef.current;
    const initialRx = rxPointRef.current;

    const map = L.map(container, {
      keyboard: true,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    const tileLayer = L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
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

    const txMarker = L.marker([initialTx.lat, initialTx.lon], {
      icon: createEndpointIcon('tx', isDarkRef.current),
      draggable: true,
      keyboard: true,
      title: 'Geser pin Tx (Pemancar)',
    }).addTo(map);

    const rxMarker = L.marker([initialRx.lat, initialRx.lon], {
      icon: createEndpointIcon('rx', isDarkRef.current),
      draggable: true,
      keyboard: true,
      title: 'Geser pin Rx (Penerima)',
    }).addTo(map);

    const polyline = L.polyline(
      [
        [initialTx.lat, initialTx.lon],
        [initialRx.lat, initialRx.lon],
      ],
      {
        color: isDarkRef.current ? '#0a84ff' : '#0066cc',
        weight: 3,
        opacity: 0.92,
        dashArray: '6 5',
      },
    ).addTo(map);

    txMarker.on('dragend', () => {
      const pos = txMarker.getLatLng();
      onTxChangeRef.current({
        lat: Number(pos.lat.toFixed(6)),
        lon: Number(pos.lng.toFixed(6)),
        label: 'Titik Tx (Manual)',
      });
    });

    rxMarker.on('dragend', () => {
      const pos = rxMarker.getLatLng();
      onRxChangeRef.current({
        lat: Number(pos.lat.toFixed(6)),
        lon: Number(pos.lng.toFixed(6)),
        label: 'Titik Rx (Manual)',
      });
    });

    map.on('click', (event: L.LeafletMouseEvent) => {
      const nextPoint: GeoPoint = {
        lat: Number(event.latlng.lat.toFixed(6)),
        lon: Number(event.latlng.lng.toFixed(6)),
        label:
          pinTargetRef.current === 'tx'
            ? 'Titik Tx (Klik Peta)'
            : 'Titik Rx (Klik Peta)',
      };
      if (pinTargetRef.current === 'tx') {
        onTxChangeRef.current(nextPoint);
      } else {
        onRxChangeRef.current(nextPoint);
      }
    });

    const bounds = L.latLngBounds(
      [initialTx.lat, initialTx.lon],
      [initialRx.lat, initialRx.lon],
    );
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });

    mapRef.current = map;
    txMarkerRef.current = txMarker;
    rxMarkerRef.current = rxMarker;
    polylineRef.current = polyline;

    const safeInvalidateSize = () => {
      if (container.clientWidth > 0 && container.clientHeight > 0) {
        map.invalidateSize();
      }
    };

    // Ensure proper tile dimensions after AnimatePresence / layout transitions.
    const rafId = window.requestAnimationFrame(safeInvalidateSize);
    const resizeTimer = window.setTimeout(safeInvalidateSize, 260);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(safeInvalidateSize);
      resizeObserver.observe(container);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      txMarkerRef.current = null;
      rxMarkerRef.current = null;
      polylineRef.current = null;
    };
  }, []);

  // Sync marker & polyline positions when coordinates change externally.
  useEffect(() => {
    txMarkerRef.current?.setLatLng([txPoint.lat, txPoint.lon]);
    rxMarkerRef.current?.setLatLng([rxPoint.lat, rxPoint.lon]);
    polylineRef.current?.setLatLngs([
      [txPoint.lat, txPoint.lon],
      [rxPoint.lat, rxPoint.lon],
    ]);
  }, [txPoint.lat, txPoint.lon, rxPoint.lat, rxPoint.lon]);

  // Keep pin and path colors crisp when switching Light / Dark Mode.
  useEffect(() => {
    txMarkerRef.current?.setIcon(createEndpointIcon('tx', isDark));
    rxMarkerRef.current?.setIcon(createEndpointIcon('rx', isDark));
    polylineRef.current?.setStyle({
      color: isDark ? '#0a84ff' : '#0066cc',
    });
  }, [isDark]);

  // Debounced Open-Meteo Geocoding search with AbortController cancellation.
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearchStatus('idle');
      setSearchMessage('');
      return;
    }

    const controller = new AbortController();
    setSearchStatus('loading');
    setSearchMessage('Mencari lokasi di Indonesia...');

    const timer = window.setTimeout(() => {
      void searchIndonesiaLocations(trimmed, controller.signal).then((res) => {
        if (controller.signal.aborted) {
          return;
        }
        setSearchResults(res.results);
        setSearchStatus(res.mode === 'offline' ? 'offline' : 'ready');
        setSearchMessage(res.message);
      });
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleFitBounds = () => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    const bounds = L.latLngBounds(
      [txPoint.lat, txPoint.lon],
      [rxPoint.lat, rxPoint.lon],
    );
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
  };

  const handlePickLocation = (item: LocationSearchResult) => {
    const nextPoint: GeoPoint = {
      lat: Number(item.lat.toFixed(6)),
      lon: Number(item.lon.toFixed(6)),
      label: item.displayLabel,
      ...(item.elevationM !== undefined ? { elevationM: item.elevationM } : {}),
    };

    const nextTx = pinTarget === 'tx' ? nextPoint : txPoint;
    const nextRx = pinTarget === 'rx' ? nextPoint : rxPoint;

    if (pinTarget === 'tx') {
      onTxChange(nextPoint);
    } else {
      onRxChange(nextPoint);
    }

    setSearchQuery('');
    setSearchResults([]);
    setSearchStatus('idle');
    setSearchMessage('');

    const map = mapRef.current;
    if (map) {
      const bounds = L.latLngBounds(
        [nextTx.lat, nextTx.lon],
        [nextRx.lat, nextRx.lon],
      );
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
    }
  };

  const handleApplyManualCoords = () => {
    const parsedTxLat = parseCoordinate(txLatInput, -90, 90);
    const parsedTxLon = parseCoordinate(txLonInput, -180, 180);
    const parsedRxLat = parseCoordinate(rxLatInput, -90, 90);
    const parsedRxLon = parseCoordinate(rxLonInput, -180, 180);

    if (parsedTxLat === null || parsedTxLon === null) {
      setCoordError(
        'Koordinat Tx tidak valid (Latitude -90..90, Longitude -180..180).',
      );
      return;
    }
    if (parsedRxLat === null || parsedRxLon === null) {
      setCoordError(
        'Koordinat Rx tidak valid (Latitude -90..90, Longitude -180..180).',
      );
      return;
    }

    setCoordError(null);
    onTxChange({
      lat: Number(parsedTxLat.toFixed(6)),
      lon: Number(parsedTxLon.toFixed(6)),
      label: txPoint.label ?? 'Titik Tx (Manual)',
    });
    onRxChange({
      lat: Number(parsedRxLat.toFixed(6)),
      lon: Number(parsedRxLon.toFixed(6)),
      label: rxPoint.label ?? 'Titik Rx (Manual)',
    });

    const map = mapRef.current;
    if (map) {
      const bounds = L.latLngBounds(
        [parsedTxLat, parsedTxLon],
        [parsedRxLat, parsedRxLon],
      );
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
    }
  };

  const telemetry = useMemo(() => {
    const distanceKm = calculateHaversineKm(txPoint, rxPoint);
    const azimuthTxToRx = calculateAzimuthDeg(txPoint, rxPoint);
    const azimuthRxToTx = calculateAzimuthDeg(rxPoint, txPoint);

    const txGround =
      txPoint.elevationM !== undefined
        ? txPoint.elevationM
        : terrainProfile.length > 0
          ? terrainProfile[0].groundElevationM
          : 0;
    const rxGround =
      rxPoint.elevationM !== undefined
        ? rxPoint.elevationM
        : terrainProfile.length > 0
          ? terrainProfile[terrainProfile.length - 1].groundElevationM
          : 0;

    const elevationDeg = calculateElevationAngleDeg(
      txGround + txTowerHeightM,
      rxGround + rxTowerHeightM,
      distanceKm,
    );

    return {
      distanceKm,
      azimuthTxToRx,
      azimuthRxToTx,
      elevationDeg,
      txGround,
      rxGround,
    };
  }, [txPoint, rxPoint, txTowerHeightM, rxTowerHeightM, terrainProfile]);

  const statusBadge =
    geoStatus === 'loading' ? (
      <Badge variant="accent" dot>
        Memuat Elevasi...
      </Badge>
    ) : geoStatus === 'live' ? (
      <Badge variant="success" dot>
        Online (Open-Meteo)
      </Badge>
    ) : geoStatus === 'offline' ? (
      <Badge variant="warning" dot>
        Mode Offline / Manual
      </Badge>
    ) : (
      <Badge variant="neutral">Siap</Badge>
    );

  return (
    <section
      aria-labelledby="map-link-picker-heading"
      className="surface-card overflow-hidden rounded-2xl"
    >
      {/* Top Toolbar: Heading, Status, Geocoding Search & Map Mode */}
      <div className="relative z-20 space-y-3 border-b border-border px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2
            id="map-link-picker-heading"
            className="text-base font-semibold tracking-tight text-ink"
          >
            Peta Lintasan Tx &amp; Rx Indonesia
          </h2>
          <div className="shrink-0">{statusBadge}</div>
        </div>

        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="geo-search-input" className="sr-only">
              Cari lokasi di Indonesia untuk memindahkan pin {pinTarget.toUpperCase()}
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="geo-search-input"
              type="text"
              inputMode="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setSearchQuery('');
                  setSearchResults([]);
                  setSearchStatus('idle');
                }
              }}
              placeholder={`Cari kota Indonesia (pin ${pinTarget.toUpperCase()})`}
              autoComplete="off"
              spellCheck={false}
              className="min-h-[44px] w-full rounded-xl border border-border-control bg-surface-subtle py-2 pr-11 pl-10 text-base text-ink placeholder:text-ink-muted transition-colors focus:border-accent focus:bg-surface focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[38px] sm:text-sm"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setSearchStatus('idle');
                }}
                aria-label="Hapus pencarian lokasi"
                className="absolute top-1/2 right-0 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-black/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent sm:right-0.5 sm:h-9 sm:w-9 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {(searchStatus === 'loading' ||
              searchStatus === 'offline' ||
              searchResults.length > 0 ||
              (searchStatus === 'ready' && searchQuery.trim().length >= 2)) && (
              <div
                role={searchResults.length > 0 ? 'listbox' : 'status'}
                aria-label="Hasil pencarian lokasi Indonesia"
                className="surface-elevated absolute top-full right-0 left-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl p-1.5"
              >
                {searchResults.length > 0 ? (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => handlePickLocation(item)}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                    >
                      <MapPin
                        className="h-4 w-4 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-ink">
                          {item.displayLabel}
                        </span>
                        <span className="rf-num block truncate text-[11px] text-ink-muted">
                          {item.lat.toFixed(5)}, {item.lon.toFixed(5)}
                          {item.elevationM !== undefined
                            ? ` · ${item.elevationM} m`
                            : ''}
                        </span>
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="px-3 py-2.5 text-xs text-ink-muted">
                    {searchMessage}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            <SegmentedControl
              layoutId="map-pin-target-pill"
              options={PIN_TARGET_OPTIONS}
              value={pinTarget}
              onChange={setPinTarget}
              ariaLabel="Pilih pin yang dipindahkan saat klik peta"
              semantics="group"
              size="sm"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={handleFitBounds}
              aria-label="Paskan tampilan peta ke kedua pin Tx dan Rx"
            >
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Paskan</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={onSwapPoints}
              aria-label="Tukar posisi koordinat Tx dan Rx"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tukar</span>
            </Button>
          </div>
        </div>

        {geoMessage && (
          <p
            role="status"
            className={`text-xs ${
              geoStatus === 'offline'
                ? 'font-medium text-status-warning-ink'
                : 'text-ink-muted'
            }`}
          >
            {geoMessage}
          </p>
        )}
      </div>

      {/* Interactive Leaflet Map Container */}
      <div className="relative z-0 h-[340px] w-full bg-[#e8eef4] sm:h-[400px] dark:bg-[#141820]">
        <div
          ref={mapContainerRef}
          aria-label="Peta interaktif penempatan titik pemancar Tx dan penerima Rx"
          className="h-full w-full"
        />
        {tileOffline && (
          <div
            role="status"
            className="pointer-events-none absolute top-3 left-14 z-[450] inline-flex items-center gap-1.5 rounded-full bg-amber-50/82 px-3 py-1 text-[11px] font-medium text-status-warning-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_4px_14px_-4px_rgba(217,119,6,0.34)] backdrop-blur-md dark:bg-[#2a1f0a]/80 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_14px_-4px_rgba(0,0,0,0.55)]"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Mode Offline: tile peta tidak tersedia, pin &amp; garis geodesik
              tetap aktif
            </span>
          </div>
        )}
      </div>

      {/* Geodesic Telemetry Readout Strip */}
      <div className="grid grid-cols-2 divide-x divide-y divide-border border-t border-border sm:grid-cols-4 sm:divide-y-0">
        <div className="px-4 py-3 sm:px-5">
          <KpiMetric
            variant="plain"
            label="Jarak Lintasan"
            value={kmFormatter.format(telemetry.distanceKm)}
            unit="km"
          />
        </div>
        <div className="px-4 py-3 sm:px-5">
          <KpiMetric
            variant="plain"
            label="Azimuth Tx ke Rx"
            value={degFormatter.format(telemetry.azimuthTxToRx)}
            unit="°"
          />
        </div>
        <div className="px-4 py-3 sm:px-5">
          <KpiMetric
            variant="plain"
            label="Azimuth Rx ke Tx"
            value={degFormatter.format(telemetry.azimuthRxToTx)}
            unit="°"
          />
        </div>
        <div className="px-4 py-3 sm:px-5">
          <KpiMetric
            variant="plain"
            label="Sudut Tilt / Elevasi"
            value={degFormatter.format(telemetry.elevationDeg)}
            unit="°"
            tone={telemetry.elevationDeg < 0 ? 'default' : 'accent'}
            sublabel={
              terrainProfile.length > 0
                ? `${Math.round(telemetry.txGround)} m ke ${Math.round(telemetry.rxGround)} m`
                : 'Estimasi datar'
            }
          />
        </div>
      </div>

      {/* Manual Coordinate Input Bar (offline & non-drag accessible fallback) */}
      <div className="border-t border-border bg-surface-subtle px-4 py-3.5 sm:px-5">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end">
          <div className="min-w-0">
            <label
              htmlFor="tx-lat-input"
              className="mb-1 block text-[11px] font-medium text-ink-muted"
            >
              Tx Latitude
            </label>
            <input
              id="tx-lat-input"
              type="text"
              inputMode="decimal"
              value={txLatInput}
              onChange={(event) => setTxLatInput(event.target.value)}
              className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface px-2.5 py-1.5 text-base text-ink focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
            />
          </div>
          <div className="min-w-0">
            <label
              htmlFor="tx-lon-input"
              className="mb-1 block text-[11px] font-medium text-ink-muted"
            >
              Tx Longitude
            </label>
            <input
              id="tx-lon-input"
              type="text"
              inputMode="decimal"
              value={txLonInput}
              onChange={(event) => setTxLonInput(event.target.value)}
              className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface px-2.5 py-1.5 text-base text-ink focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
            />
          </div>
          <div className="min-w-0">
            <label
              htmlFor="rx-lat-input"
              className="mb-1 block text-[11px] font-medium text-ink-muted"
            >
              Rx Latitude
            </label>
            <input
              id="rx-lat-input"
              type="text"
              inputMode="decimal"
              value={rxLatInput}
              onChange={(event) => setRxLatInput(event.target.value)}
              className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface px-2.5 py-1.5 text-base text-ink focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
            />
          </div>
          <div className="min-w-0">
            <label
              htmlFor="rx-lon-input"
              className="mb-1 block text-[11px] font-medium text-ink-muted"
            >
              Rx Longitude
            </label>
            <input
              id="rx-lon-input"
              type="text"
              inputMode="decimal"
              value={rxLonInput}
              onChange={(event) => setRxLonInput(event.target.value)}
              className="rf-num min-h-[44px] w-full rounded-xl border border-border-control bg-surface px-2.5 py-1.5 text-base text-ink focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent sm:min-h-[36px] sm:text-xs"
            />
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleApplyManualCoords}
            className="col-span-2 sm:col-span-4 lg:col-span-1"
          >
            Terapkan Koordinat
          </Button>
        </div>

        {coordError && (
          <p
            role="alert"
            className="mt-2 text-xs font-medium text-status-danger-ink"
          >
            {coordError}
          </p>
        )}

        <p className="mt-2 text-[11px] text-ink-muted">
          Tx: <span className="font-medium text-ink">{txPoint.label ?? 'Titik Tx'}</span>{' '}
          | Rx: <span className="font-medium text-ink">{rxPoint.label ?? 'Titik Rx'}</span>
        </p>
      </div>
    </section>
  );
}
