import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import * as polyline from '@mapbox/polyline';
import type { Activity } from './types';
import { hasRoute, routeForActivity } from '@/core/routeFallback';
import type { AnnotationMap } from './annotations';
import { buildHoverCard, hoverCardToHtml } from './hoverCard';
import { useLocale } from '@/hooks/useLocale';
import './RunRouteMap.css';

export interface RunRouteMapProps {
  activities: Activity[];
  allActivities?: Activity[];
  /** Tags/notes shown in the hover popup; optional so the map works without them. */
  annotations?: AnnotationMap;
  selectedActivity?: Activity | null;
  dark?: boolean;
  onClearSelection?: () => void;
}

// Token-free CARTO vector basemaps (MapLibre), the same pair PlacesPage uses.
// running_page needed a Mapbox token even for third-party tiles; MapLibre is
// the token-free fork, so `mapboxgl.accessToken`, the `mapbox` provider branch
// and the retry UI are all gone.
const LIGHT_STYLE =
  'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json';
const DARK_STYLE =
  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

// Shared by the route lines and the overview dots so a dot matches its line.
const ROUTE_COLOR: maplibregl.ExpressionSpecification = [
  'match',
  ['get', 'type'],
  'Run',
  '#f97316',
  'Ride',
  '#3b82f6',
  '#4dd2ff',
];

const reduceMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const routeCache = new WeakMap<
  Activity,
  {
    type: 'Feature';
    /** `key` is Activity.start_date_local, used to find the activity on hover. */
    properties: { type: string; key: string };
    geometry: { type: 'LineString'; coordinates: number[][] };
  }[]
>();

export function RunRouteMapCanvas({
  activities,
  allActivities = activities,
  annotations,
  selectedActivity,
  dark,
  onClearSelection,
}: RunRouteMapProps) {
  const { locale } = useLocale();
  const zh = locale === 'zh';
  const panelRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  // Read by the map's mouse handlers, which are bound once per map instance.
  const hoverDataRef = useRef({
    byKey: new Map<string, Activity>(),
    annotations,
    locale,
  });
  useEffect(() => {
    hoverDataRef.current = {
      byKey: new Map(allActivities.map((a) => [a.start_date_local, a])),
      annotations,
      locale,
    };
  }, [allActivities, annotations, locale]);
  const styleReadyRef = useRef(false);
  const cameraRef = useRef<maplibregl.CameraOptions | null>(null);
  const fittedRef = useRef<unknown>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading'
  );

  const displayActivity = useMemo(
    () =>
      selectedActivity
        ? routeForActivity(selectedActivity, allActivities)
        : null,
    [selectedActivity, allActivities]
  );
  const fallbackActivity =
    selectedActivity && !hasRoute(selectedActivity) ? displayActivity : null;

  const routes = useMemo(() => {
    const items = selectedActivity
      ? displayActivity
        ? [displayActivity]
        : []
      : activities;
    return items.flatMap((activity) => {
      const cached = routeCache.get(activity);
      if (cached) return cached;
      if (!activity.summary_polyline) return [];
      try {
        const coordinates = polyline
          .decode(activity.summary_polyline)
          .map(([lat, lng]) => [lng, lat])
          .filter(
            ([lng, lat]) =>
              Number.isFinite(lng) &&
              Number.isFinite(lat) &&
              Math.abs(lng) <= 180 &&
              Math.abs(lat) <= 90
          );
        if (coordinates.length < 2) return [];
        const features = [
          {
            type: 'Feature' as const,
            properties: { type: activity.type, key: activity.start_date_local },
            geometry: { type: 'LineString' as const, coordinates },
          },
        ];
        routeCache.set(activity, features);
        return features;
      } catch {
        return [];
      }
    });
  }, [activities, selectedActivity, displayActivity]);

  // One dot per route, placed at the midpoint of the track. At city/country
  // zoom a 2px line is a barely visible speck; the dots (same size/style as
  // the Places map) make each route findable and hoverable from far away.
  const dots = useMemo(
    () =>
      routes.map((route) => {
        const coords = route.geometry.coordinates;
        return {
          type: 'Feature' as const,
          properties: route.properties,
          geometry: {
            type: 'Point' as const,
            coordinates: coords[Math.floor(coords.length / 2)],
          },
        };
      }),
    [routes]
  );

  const routeBounds = useMemo(() => {
    const bounds = new maplibregl.LngLatBounds();
    for (const route of routes) {
      for (const coord of route.geometry.coordinates)
        bounds.extend(coord as [number, number]);
    }
    return bounds;
  }, [routes]);

  const fitRoutes = useCallback(() => {
    const map = mapRef.current;
    if (!map || routeBounds.isEmpty()) return;
    map.fitBounds(routeBounds, {
      padding: { top: 35, bottom: 35, left: 35, right: 65 },
      maxZoom: selectedActivity ? 16 : 13,
      duration: reduceMotion() ? 0 : 500,
    });
  }, [routeBounds, selectedActivity]);

  const drawRoutes = useCallback(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const data = { type: 'FeatureCollection' as const, features: routes };
    const source = map.getSource('routes') as
      | maplibregl.GeoJSONSource
      | undefined;
    if (source) {
      source.setData(data);
    } else {
      map.addSource('routes', { type: 'geojson', data });
      // Invisible, wide copy of the routes so a 2px line is easy to hover.
      map.addLayer({
        id: 'routes-hit',
        type: 'line',
        source: 'routes',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-width': 14, 'line-opacity': 0 },
      });
      map.addLayer({
        id: 'routes',
        type: 'line',
        source: 'routes',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ROUTE_COLOR },
      });
    }
    const dotData = { type: 'FeatureCollection' as const, features: dots };
    const dotSource = map.getSource('route-dots') as
      | maplibregl.GeoJSONSource
      | undefined;
    if (dotSource) {
      dotSource.setData(dotData);
    } else {
      map.addSource('route-dots', { type: 'geojson', data: dotData });
      map.addLayer({
        id: 'route-dots',
        type: 'circle',
        source: 'route-dots',
        paint: {
          'circle-radius': 7,
          'circle-color': ROUTE_COLOR,
          'circle-stroke-width': 2,
          'circle-stroke-color': 'rgba(255,255,255,0.85)',
          'circle-opacity': 0.9,
        },
      });
    }
    // With one route selected the line itself is the subject; hide the dots.
    map.setLayoutProperty(
      'route-dots',
      'visibility',
      selectedActivity ? 'none' : 'visible'
    );
    map.setPaintProperty('routes', 'line-width', selectedActivity ? 3.5 : 2);
    map.setPaintProperty('routes', 'line-opacity', selectedActivity ? 1 : 0.7);
    if (fittedRef.current !== routes) {
      fittedRef.current = routes;
      fitRoutes();
    }
  }, [routes, dots, selectedActivity, fitRoutes]);

  useEffect(() => {
    if (!containerRef.current || !panelRef.current) return;
    styleReadyRef.current = false;
    setStatus('loading');
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: dark === false ? LIGHT_STYLE : DARK_STYLE,
      center: [121.4, 31.2],
      zoom: 10,
      attributionControl: false,
      ...cameraRef.current,
    });
    mapRef.current = map;
    (window as Window & { __runMap?: maplibregl.Map }).__runMap = map;
    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      'top-right'
    );
    map.addControl(
      new maplibregl.FullscreenControl({ container: panelRef.current }),
      'top-right'
    );
    map.addControl(
      new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 90 }),
      'bottom-left'
    );

    // Hover popup over a route. Map-level listeners (not layer-scoped) so that
    // nothing is queried while the style is reloading and the layer is absent.
    const popup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      maxWidth: '360px',
      className: 'run-route-hover-popup',
    });
    popupRef.current = popup;
    let hoveredKey: string | null = null;
    const hidePopup = () => {
      hoveredKey = null;
      popup.remove();
      map.getCanvas().style.cursor = '';
    };
    const onMove = (event: maplibregl.MapMouseEvent) => {
      const layers = ['route-dots', 'routes-hit'].filter((id) =>
        map.getLayer(id)
      );
      if (!layers.length) return hidePopup();
      const [feature] = map.queryRenderedFeatures(event.point, { layers });
      const key = feature?.properties?.key as string | undefined;
      const {
        byKey,
        annotations: anns,
        locale: loc,
      } = hoverDataRef.current;
      const activity = key ? byKey.get(key) : undefined;
      if (!activity) return hidePopup();
      map.getCanvas().style.cursor = 'pointer';
      if (key !== hoveredKey) {
        hoveredKey = key ?? null;
        popup.setHTML(
          hoverCardToHtml(
            buildHoverCard(activity, anns?.[activity.start_date_local], loc)
          )
        );
      }
      popup.setLngLat(event.lngLat);
      if (!popup.isOpen()) popup.addTo(map);
    };
    const onStyleLoad = () => {
      styleReadyRef.current = true;
      fittedRef.current = null;
      drawRoutes();
    };
    const onIdle = () => setStatus('ready');
    const onError = () => setStatus('error');
    map.on('mousemove', onMove);
    map.on('mouseout', hidePopup);
    map.on('style.load', onStyleLoad);
    map.on('idle', onIdle);
    map.on('error', onError);
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(containerRef.current);

    return () => {
      cameraRef.current = {
        center: map.getCenter(),
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      };
      observer.disconnect();
      map.off('mousemove', onMove);
      map.off('mouseout', hidePopup);
      map.off('style.load', onStyleLoad);
      map.off('idle', onIdle);
      map.off('error', onError);
      popup.remove();
      popupRef.current = null;
      map.remove();
      mapRef.current = null;
      delete (window as Window & { __runMap?: maplibregl.Map }).__runMap;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark]);

  useEffect(() => {
    drawRoutes();
  }, [drawRoutes]);

  useEffect(() => {
    let frame = 0;
    const onFullscreen = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        mapRef.current?.resize();
        fitRoutes();
      });
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('fullscreenchange', onFullscreen);
    };
  }, [fitRoutes]);

  return (
    <section
      ref={panelRef}
      className="run-route-map"
      aria-label={zh ? '路线地图' : 'Route map'}
    >
      <div className="run-route-map-header">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">
            {zh ? '路线地图' : 'Route map'}
          </h2>
          <p
            className="truncate text-xs text-[var(--color-muted)]"
            title={selectedActivity?.name}
          >
            {selectedActivity
              ? `${selectedActivity.name} · ${(selectedActivity.distance / 1000).toFixed(1)} km`
              : `${routes.length.toLocaleString()} ${zh ? '条轨迹' : 'routes'}`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {selectedActivity && onClearSelection && (
            <button className="run-route-map-action" onClick={onClearSelection}>
              {zh ? '返回总览' : 'Overview'}
            </button>
          )}
          <button
            className="run-route-map-action"
            disabled={!routes.length}
            onClick={fitRoutes}
            title={zh ? '将所有当前轨迹完整放入视野' : 'Fit all current routes'}
          >
            {zh ? '定位轨迹' : 'Fit routes'}
          </button>
        </div>
      </div>
      {fallbackActivity && (
        <p
          role="status"
          className="px-4 pb-2 text-xs text-[var(--color-muted)]"
        >
          {zh
            ? `此活动没有可用的 GPS 轨迹，现显示之前最近一次有轨迹的活动：${fallbackActivity.name}（${fallbackActivity.start_date_local}）。`
            : `This activity has no usable GPS route. Showing the most recent earlier mapped activity: ${fallbackActivity.name} (${fallbackActivity.start_date_local}).`}
        </p>
      )}
      <div className="run-route-map-body">
        <div ref={containerRef} className="h-full w-full" />
        {!routes.length && (
          <div className="run-route-map-empty" role="status">
            {zh
              ? selectedActivity
                ? '这次活动没有 GPS 轨迹'
                : '当前筛选没有 GPS 轨迹'
              : 'No GPS route available'}
          </div>
        )}
      </div>
      <div className="run-route-map-footer">
        <span role="status" aria-live="polite">
          {status === 'error'
            ? zh
              ? '底图加载失败'
              : 'Basemap failed to load'
            : status === 'loading'
              ? zh
                ? '正在加载地图…'
                : 'Loading map…'
              : zh
                ? '底图 · CARTO'
                : 'Basemap · CARTO'}
        </span>
      </div>
    </section>
  );
}
