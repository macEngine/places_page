import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import * as polyline from '@mapbox/polyline';
import type { Activity } from '../types';
import { useLocale } from '../hooks/useLocale';
import { popupHtml, tagFromClick } from '../core/placePopup';
import './RouteMap.css';

export interface RouteMapProps {
  activities: Activity[];
  allActivities?: Activity[];
  selectedActivity?: Activity | null;
  dark?: boolean;
  onClearSelection?: () => void;
  /** Clicking a dot selects that place (same as clicking its tile/row). */
  onSelectActivity?: (a: Activity) => void;
  /**
   * Clicking a tag inside the popup. When set, popup tags render as buttons;
   * when unset (home page, no tag filter there) they stay plain text.
   */
  onTagClick?: (tag: string) => void;
}

// Token-free CARTO vector basemaps (MapLibre). running_page needed a Mapbox
// token even for third-party tiles; MapLibre is the token-free fork.
const LIGHT_STYLE =
  'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json';
const DARK_STYLE =
  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

const HOVER_LOCK_DELAY_MS = 3000;

const reduceMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A place's WGS-84 position, decoded from its degenerate route polyline. */
function pointOf(activity: Activity): [number, number] | null {
  if (!activity.summary_polyline) return null;
  try {
    const coords = polyline.decode(activity.summary_polyline);
    if (coords.length === 0) return null;
    const [lat, lng] = coords[0];
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return [lng, lat];
  } catch {
    return null;
  }
}

function accentColor(): string {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue('--color-accent')
    .trim();
  return value || '#0c4a6e';
}

export function RouteMapCanvas({
  activities,
  selectedActivity,
  dark,
  onClearSelection,
  onSelectActivity,
  onTagClick,
}: RouteMapProps) {
  const { locale } = useLocale();
  const zh = locale === 'zh';
  const panelRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleReadyRef = useRef(false);
  const cameraRef = useRef<maplibregl.CameraOptions | null>(null);
  const fittedRef = useRef<unknown>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const popupLayoutRef = useRef<() => void>(() => {});
  const pinnedRef = useRef<number | null>(null);
  const pointsRef = useRef<{ activity: Activity; lngLat: [number, number] }[]>([]);
  const zhRef = useRef(false);
  const onSelectRef = useRef<RouteMapProps['onSelectActivity']>(undefined);
  const onTagClickRef = useRef<RouteMapProps['onTagClick']>(undefined);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading'
  );

  const selectedId = selectedActivity?.run_id ?? null;

  const points = useMemo(
    () =>
      activities
        .map((activity) => ({ activity, lngLat: pointOf(activity) }))
        .filter(
          (p): p is { activity: Activity; lngLat: [number, number] } =>
            p.lngLat !== null
        ),
    [activities]
  );

  pointsRef.current = points;
  zhRef.current = zh;
  onSelectRef.current = onSelectActivity;
  onTagClickRef.current = onTagClick;

  const featureData = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: points.map(({ activity, lngLat }) => ({
        type: 'Feature' as const,
        properties: {
          selected: activity.run_id === selectedId,
          name: activity.name,
          run_id: activity.run_id,
        },
        geometry: { type: 'Point' as const, coordinates: lngLat },
      })),
    }),
    [points, selectedId]
  );

  const bounds = useMemo(() => {
    const b = new maplibregl.LngLatBounds();
    for (const { lngLat } of points) b.extend(lngLat);
    return b;
  }, [points]);

  const fitPlaces = useCallback(() => {
    const map = mapRef.current;
    if (!map || bounds.isEmpty()) return;
    map.fitBounds(bounds, {
      padding: { top: 35, bottom: 35, left: 35, right: 65 },
      maxZoom: selectedActivity ? 15 : 13,
      duration: reduceMotion() ? 0 : 500,
    });
  }, [bounds, selectedActivity]);

  const circleColor = (): maplibregl.ExpressionSpecification => [
    'case',
    ['get', 'selected'],
    accentColor(),
    '#f97316',
  ];

  const draw = useCallback(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const source = map.getSource('places') as
      | maplibregl.GeoJSONSource
      | undefined;
    if (source) {
      source.setData(featureData);
    } else {
      map.addSource('places', { type: 'geojson', data: featureData });
      map.addLayer({
        id: 'place-circles',
        type: 'circle',
        source: 'places',
        paint: {
          'circle-radius': ['case', ['get', 'selected'], 9, 6],
          'circle-color': circleColor(),
          'circle-stroke-width': 2,
          'circle-stroke-color': 'rgba(255,255,255,0.85)',
          'circle-opacity': 0.9,
        },
      });
    }
    map.setPaintProperty('place-circles', 'circle-color', circleColor());
    const popup = popupRef.current;
    if (popup && pinnedRef.current !== null) {
      const hit = points.find((p) => p.activity.run_id === pinnedRef.current);
      if (hit) {
        popup
          .setLngLat(hit.lngLat)
          .setHTML(
            popupHtml(hit.activity, zhRef.current, {
              clickableTags: Boolean(onTagClickRef.current),
            })
          );
        if (!popup.isOpen()) popup.addTo(map);
        popupLayoutRef.current();
      } else {
        popup.remove();
      }
    }
    if (fittedRef.current !== featureData) {
      fittedRef.current = featureData;
      const selected = points.find((p) => p.activity.run_id === selectedId);
      if (selected) {
        map.flyTo({
          center: selected.lngLat,
          zoom: 14,
          duration: reduceMotion() ? 0 : 600,
        });
      } else {
        fitPlaces();
      }
    }
  }, [featureData, points, selectedId, fitPlaces]);

  useEffect(() => {
    if (!containerRef.current || !panelRef.current) return;
    styleReadyRef.current = false;
    setStatus('loading');
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: dark === false ? LIGHT_STYLE : DARK_STYLE,
      center: [116.4, 39.9],
      zoom: 3,
      attributionControl: false,
      ...cameraRef.current,
    });
    mapRef.current = map;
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
    const popup = new maplibregl.Popup({
      closeButton: true,
      closeOnClick: false,
      maxWidth: '280px',
      offset: 10,
      className: 'place-popup-wrap',
    });
    popupRef.current = popup;

    // Keep a popup inside the map viewport even when its image is tall. The
    // body scrolls within whichever side of the anchor has more room. Re-run
    // after lazy images load because MapLibre does not automatically position
    // a popup again when late-loading content changes its height.
    const boundPopupElements = new WeakSet<HTMLElement>();
    let layoutFrame = 0;
    const refreshPopupLayout = () => {
      cancelAnimationFrame(layoutFrame);
      layoutFrame = requestAnimationFrame(() => {
        const element = popup.getElement();
        if (!element || !popup.isOpen()) return;
        const body = element.querySelector<HTMLElement>('.place-popup');
        if (!body) return;

        const mapHeight = map.getContainer().clientHeight;
        const projected = map.project(popup.getLngLat());
        const anchorY = Math.max(0, Math.min(mapHeight, projected.y));
        const available = Math.max(anchorY, mapHeight - anchorY);
        element.style.setProperty(
          '--place-popup-max-height',
          `${Math.max(96, Math.floor(available - 44))}px`
        );

        body.tabIndex = 0;
        body.setAttribute('role', 'region');
        const name = body
          .querySelector<HTMLElement>('.place-popup-name')
          ?.textContent?.trim();
        body.setAttribute(
          'aria-label',
          `${zhRef.current ? '地点详情' : 'Place details'}${name ? `: ${name}` : ''}`
        );

        // Re-evaluate MapLibre's top/bottom anchor after the body height is
        // capped. Calling the public setter schedules its normal position pass.
        popup.setLngLat(popup.getLngLat());
      });
    };
    popupLayoutRef.current = refreshPopupLayout;

    let hoverLockTimer: number | null = null;
    let hoveredId: number | null = null;
    let preservePopupStateOnClose = false;
    const clearHoverLockTimer = () => {
      if (hoverLockTimer !== null) window.clearTimeout(hoverLockTimer);
      hoverLockTimer = null;
    };

    const bindPopupElement = () => {
      const element = popup.getElement();
      if (!element || boundPopupElements.has(element)) return;
      boundPopupElements.add(element);

      // Let the popup consume scrolling gestures instead of zooming/panning
      // the map underneath it. CSS overscroll-behavior handles scroll chaining.
      const stopMapGesture = (event: Event) => event.stopPropagation();
      element.addEventListener('wheel', stopMapGesture, { passive: true });
      element.addEventListener('touchmove', stopMapGesture, { passive: true });
      element.addEventListener('load', refreshPopupLayout, true);
      element.addEventListener('click', (event) => {
        const tag = tagFromClick(event.target);
        if (!tag) return;
        event.stopPropagation();
        onTagClickRef.current?.(tag);
      });
    };

    popup.on('close', () => {
      if (preservePopupStateOnClose) return;
      clearHoverLockTimer();
      hoveredId = null;
      pinnedRef.current = null;
      cancelAnimationFrame(layoutFrame);
    });
    popup.on('open', () => {
      bindPopupElement();
      refreshPopupLayout();
    });
    const byId = (id: unknown) =>
      pointsRef.current.find((p) => p.activity.run_id === Number(id));
    const popupPlacement = (lngLat: [number, number]) => {
      const point = map.project(lngLat);
      const container = map.getContainer();
      const vertical = point.y <= container.clientHeight / 2 ? 'top' : 'bottom';
      const preferredWidth = 280;
      const popupHalfWidth = preferredWidth / 2;
      const edgePadding = 12;
      let anchor: NonNullable<maplibregl.PopupOptions['anchor']> = vertical;
      let availableWidth =
        2 *
        Math.min(
          point.x - edgePadding,
          container.clientWidth - point.x - edgePadding
        );
      if (point.x < popupHalfWidth + edgePadding) {
        anchor = `${vertical}-left`;
        availableWidth = container.clientWidth - point.x - edgePadding;
      } else if (
        point.x >
        container.clientWidth - popupHalfWidth - edgePadding
      ) {
        anchor = `${vertical}-right`;
        availableWidth = point.x - edgePadding;
      }
      return {
        anchor,
        maxWidth: Math.max(1, Math.min(preferredWidth, availableWidth)),
      };
    };
    const showHit = (hit: {
      activity: Activity;
      lngLat: [number, number];
    }) => {
      // Choose from the marker position, not the popup's transient content
      // height. setHTML() briefly measures an uncapped lazy image, which can
      // otherwise make MapLibre pick the wrong direction when switching dots.
      const placement = popupPlacement(hit.lngLat);
      popup.options.anchor = placement.anchor;
      popup.setMaxWidth(`${Math.floor(placement.maxWidth)}px`);
      popup
        .setLngLat(hit.lngLat)
        .setHTML(
          popupHtml(hit.activity, zhRef.current, {
            clickableTags: Boolean(onTagClickRef.current),
          })
        );
      // addTo() internally remove()s first, which fires 'close'. This is an
      // internal open, not a user close, so preserve lock state.
      if (!popup.isOpen()) {
        preservePopupStateOnClose = true;
        popup.addTo(map);
        preservePopupStateOnClose = false;
      }
      refreshPopupLayout();
    };
    const onEnter = (e: maplibregl.MapLayerMouseEvent) => {
      map.getCanvas().style.cursor = 'pointer';
      const hit = byId(e.features?.[0]?.properties?.run_id);
      if (!hit) return;

      // Always preview the newly hovered point, even while another popup is
      // locked. Leaving before three seconds restores the previous lock.
      clearHoverLockTimer();
      showHit(hit);
      hoveredId = hit.activity.run_id;
      hoverLockTimer = window.setTimeout(() => {
        if (hoveredId !== hit.activity.run_id) return;
        pinnedRef.current = hit.activity.run_id;
        hoverLockTimer = null;
      }, HOVER_LOCK_DELAY_MS);
    };
    const onLeave = () => {
      map.getCanvas().style.cursor = '';
      clearHoverLockTimer();
      hoveredId = null;
      const pinned = byId(pinnedRef.current);
      if (pinned) showHit(pinned);
      else popup.remove();
    };
    const onClick = (e: maplibregl.MapLayerMouseEvent) => {
      const hit = byId(e.features?.[0]?.properties?.run_id);
      if (!hit) return;
      clickedDot = true;
      clearHoverLockTimer();
      hoveredId = null;
      showHit(hit);
      pinnedRef.current = hit.activity.run_id;
      onSelectRef.current?.(hit.activity);
    };
    let clickedDot = false;
    const onMapClick = (e: maplibregl.MapMouseEvent) => {
      // click on empty map: unpin. The layer handler above runs first and
      // flags dot clicks, so we do not re-query features here (the source may
      // be mid-update after selection and return nothing).
      if (clickedDot) {
        clickedDot = false;
        return;
      }
      void e;
      clearHoverLockTimer();
      hoveredId = null;
      if (popup.isOpen()) popup.remove();
    };
    const onStyleLoad = () => {
      styleReadyRef.current = true;
      fittedRef.current = null;
      draw();
      map.on('mouseenter', 'place-circles', onEnter);
      map.on('mouseleave', 'place-circles', onLeave);
      map.on('click', 'place-circles', onClick);
      map.on('click', onMapClick);
    };
    const onIdle = () => setStatus('ready');
    const onError = () => setStatus('error');
    map.on('style.load', onStyleLoad);
    map.on('idle', onIdle);
    map.on('error', onError);
    const observer = new ResizeObserver(() => {
      map.resize();
      refreshPopupLayout();
    });
    observer.observe(containerRef.current);
    return () => {
      cameraRef.current = {
        center: map.getCenter(),
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      };
      observer.disconnect();
      map.off('style.load', onStyleLoad);
      map.off('idle', onIdle);
      map.off('error', onError);
      clearHoverLockTimer();
      hoveredId = null;
      cancelAnimationFrame(layoutFrame);
      popupLayoutRef.current = () => {};
      popup.remove();
      popupRef.current = null;
      pinnedRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    let frame = 0;
    const onFullscreen = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        mapRef.current?.resize();
        fitPlaces();
        popupLayoutRef.current();
      });
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('fullscreenchange', onFullscreen);
    };
  }, [fitPlaces]);

  return (
    <section
      ref={panelRef}
      className="route-map"
      aria-label={zh ? '地点地图' : 'Place map'}
    >
      <div className="route-map-header">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">
            {zh ? '地点地图' : 'Place map'}
          </h2>
          <p
            className="truncate text-xs text-[var(--color-muted)]"
            title={selectedActivity?.name}
          >
            {selectedActivity
              ? selectedActivity.name
              : `${points.length.toLocaleString()} ${zh ? '个地点' : 'places'}`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {selectedActivity && onClearSelection && (
            <button className="route-map-action" onClick={onClearSelection}>
              {zh ? '返回总览' : 'Overview'}
            </button>
          )}
          <button
            className="route-map-action"
            disabled={!points.length}
            onClick={fitPlaces}
            title={zh ? '将所有地点放入视野' : 'Fit all places'}
          >
            {zh ? '定位地点' : 'Fit places'}
          </button>
        </div>
      </div>
      <div className="route-map-body">
        <div ref={containerRef} className="h-full w-full" />
        {!points.length && (
          <div className="route-map-empty" role="status">
            {zh ? '当前筛选没有地点' : 'No places to show'}
          </div>
        )}
      </div>
      <div className="route-map-footer">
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
