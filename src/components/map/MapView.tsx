import maplibregl, { type GeoJSONSource, type LayerSpecification, type Map as MLMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';
import type { FeatureCollection } from 'geojson';
import { getTexture } from '../../lib/textures';
import { haversine } from '../../lib/geo';
import { geoEngine } from '../../services/geoEngine';
import { friendsSim, type LiveFriend } from '../../services/friendsSim';
import { heatPoints, skylineHexes, trackLines } from '../../services/heatData';
import { walkSimulator } from '../../services/locationSources';
import { positionBus, replayBus } from '../../services/positionBus';
import { getAllActivities } from '../../services/storageService';
import { useAppStore } from '../../store/useAppStore';
import type { HeatMode, ResolvedFogStyle } from '../../types';
import { avatarSvg } from '../ui/avatarArt';
import { EDGE_SOURCE, FOG_SOURCE, VEIL_SOURCE, fogLayers, veilLayer } from './fogLayers';
import { buildStyle } from './mapStyles';
import { setMapInstance } from './mapRef';

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
const PIXEL_RATIO: Record<string, number> = {
  'tex-studs': 2,
  'tex-studs-grey': 2,
  'leaf-0': 2,
  'leaf-1': 2,
  'leaf-2': 2,
  'leaf-3': 2,
  'lm-medal': 2,
  'lm-unknown': 2
};

const CUSTOM_SOURCES = [FOG_SOURCE, EDGE_SOURCE, VEIL_SOURCE, 'trail', 'heat-points', 'heat-lines', 'skyline', 'landmarks', 'friend-trails', 'mystery-area'];

function effectiveFog(): ResolvedFogStyle {
  const { settings, resolvedFog } = useAppStore.getState();
  return settings.fogStyle === 'dynamic' ? resolvedFog : settings.fogStyle;
}

function setSource(map: MLMap, id: string, data: FeatureCollection | GeoJSON.Feature) {
  const src = map.getSource(id) as GeoJSONSource | undefined;
  if (src) src.setData(data);
}

function heatLayers(mode: HeatMode): LayerSpecification[] {
  if (mode === 'heat') {
    return [
      {
        id: 'heat-glow-line',
        type: 'line',
        source: 'heat-lines',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#C8FF00', 'line-width': 10, 'line-blur': 9, 'line-opacity': 0.28 }
      },
      {
        id: 'heat-map',
        type: 'heatmap',
        source: 'heat-points',
        paint: {
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 12, 6, 16, 22, 19, 50],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 12, 0.4, 17, 1.1],
          'heatmap-weight': 0.35,
          'heatmap-opacity': 0.9,
          'heatmap-color': [
            'interpolate', ['linear'], ['heatmap-density'],
            0, 'rgba(0,0,0,0)',
            0.15, 'rgba(60,110,0,0.35)',
            0.4, 'rgba(140,210,0,0.7)',
            0.7, '#C8FF00',
            1, '#F4FFD1'
          ]
        }
      }
    ];
  }
  if (mode === 'thermal') {
    return [
      {
        id: 'heat-map',
        type: 'heatmap',
        source: 'heat-points',
        paint: {
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 12, 8, 16, 26, 19, 60],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 17, 1.2],
          'heatmap-weight': 0.4,
          'heatmap-opacity': 0.92,
          'heatmap-color': [
            'interpolate', ['linear'], ['heatmap-density'],
            0, 'rgba(59,7,100,0)',
            0.1, 'rgba(59,7,100,0.75)',
            0.35, '#EC4899',
            0.65, '#F97316',
            1, '#FEF08A'
          ]
        }
      }
    ];
  }
  if (mode === 'skyline') {
    return [
      {
        id: 'skyline-3d',
        type: 'fill-extrusion',
        source: 'skyline',
        paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'visits'], 1, '#4D7C0F', 2, '#84CC16', 3, '#C8FF00', 5, '#F4FFD1'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.88,
          'fill-extrusion-vertical-gradient': true
        }
      }
    ];
  }
  return [];
}

function overlayLayers(): LayerSpecification[] {
  const { settings } = useAppStore.getState();
  const fog = effectiveFog();
  const list: LayerSpecification[] = [...fogLayers(fog)];
  if (settings.hardcore) list.push(veilLayer(fog));
  list.push(...heatLayers(settings.heatMode));
  list.push(
    {
      id: 'mystery-area-fill',
      type: 'circle',
      source: 'mystery-area',
      paint: {
        'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 12, 6, 16, 40, 19, 300],
        'circle-color': 'rgba(200,255,0,0.08)',
        'circle-stroke-color': 'rgba(200,255,0,0.6)',
        'circle-stroke-width': 1.5,
        'circle-pitch-alignment': 'map'
      }
    },
    {
      id: 'friend-trails',
      type: 'line',
      source: 'friend-trails',
      layout: { 'line-join': 'round', 'line-cap': 'round', visibility: settings.showFriends ? 'visible' : 'none' },
      paint: { 'line-color': ['get', 'color'], 'line-width': 4, 'line-opacity': 0.75, 'line-blur': 1 }
    },
    {
      id: 'trail-glow',
      type: 'line',
      source: 'trail',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-width': ['interpolate', ['linear'], ['zoom'], 13, 6, 18, 22],
        'line-blur': ['interpolate', ['linear'], ['zoom'], 13, 4, 18, 14],
        'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, 'rgba(200,255,0,0)', 0.6, 'rgba(200,255,0,0.25)', 1, 'rgba(200,255,0,0.7)']
      }
    },
    {
      id: 'trail-core',
      type: 'line',
      source: 'trail',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-width': ['interpolate', ['linear'], ['zoom'], 13, 2, 18, 5],
        'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, 'rgba(200,255,0,0)', 0.5, 'rgba(200,255,0,0.6)', 1, '#E8FF8A']
      }
    },
    {
      id: 'lm-pulse',
      type: 'circle',
      source: 'landmarks',
      filter: ['==', ['get', 'discovered'], false],
      layout: { visibility: settings.showLandmarks ? 'visible' : 'none' },
      paint: {
        'circle-radius': 16,
        'circle-color': 'rgba(200,255,0,0)',
        'circle-stroke-color': '#C8FF00',
        'circle-stroke-width': 2,
        'circle-stroke-opacity': 0.6,
        'circle-pitch-alignment': 'viewport'
      }
    },
    {
      id: 'lm-unknown',
      type: 'symbol',
      source: 'landmarks',
      filter: ['==', ['get', 'discovered'], false],
      layout: {
        visibility: settings.showLandmarks ? 'visible' : 'none',
        'icon-image': 'lm-unknown',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.55, 16, 1],
        'icon-allow-overlap': true
      }
    },
    {
      id: 'lm-medal',
      type: 'symbol',
      source: 'landmarks',
      filter: ['==', ['get', 'discovered'], true],
      layout: {
        visibility: settings.showLandmarks ? 'visible' : 'none',
        'icon-image': 'lm-medal',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 16, 1.05],
        'icon-allow-overlap': true,
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Bold'],
        'text-size': 11,
        'text-offset': [0, 2.4],
        'text-anchor': 'top',
        'text-optional': true,
        'text-max-width': 9
      },
      paint: { 'text-color': '#FFE58A', 'text-halo-color': '#0B0C10', 'text-halo-width': 1.6 }
    }
  );
  return list;
}

function buildAvatarEl(): { root: HTMLDivElement; arrow: HTMLDivElement; face: HTMLDivElement } {
  const root = document.createElement('div');
  root.className = 'fl-avatar';
  root.innerHTML = `
    <div class="fl-avatar-pulse"></div>
    <div class="fl-avatar-arrow"><svg viewBox="0 0 24 24"><path d="M12 2 L19 14 L12 11 L5 14 Z" fill="#C8FF00"/></svg></div>
    <div class="fl-avatar-ring"><div class="fl-avatar-face"></div></div>
    <div class="fl-avatar-label">DU</div>`;
  return {
    root,
    arrow: root.querySelector('.fl-avatar-arrow') as HTMLDivElement,
    face: root.querySelector('.fl-avatar-face') as HTMLDivElement
  };
}

function buildFriendEl(f: LiveFriend): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'fl-friend';
  el.innerHTML = `<div class="fl-friend-dot" style="border-color:${f.color};box-shadow:0 0 14px ${f.color}"><span>${f.initials}</span></div><div class="fl-friend-name" style="color:${f.color}">${f.name}</div>`;
  return el;
}

export default function MapView() {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);

  useEffect(() => {
    if (!container.current) return;
    const st = useAppStore.getState();
    const start = st.position ?? { lng: 13.3889, lat: 52.517 };
    const map = new maplibregl.Map({
      container: container.current,
      style: buildStyle(st.settings.mapStyle),
      center: [start.lng, start.lat],
      zoom: 16.2,
      pitch: 52,
      bearing: -15,
      maxPitch: 75,
      attributionControl: { compact: true },
      fadeDuration: 150,
      canvasContextAttributes: { antialias: true }
    });
    mapRef.current = map;
    setMapInstance(map);
    if (import.meta.env.DEV) (window as unknown as { __map?: MLMap }).__map = map;

    const disposers: (() => void)[] = [];
    let trail: [number, number][] = [];
    let trailDirty = false;
    let fogDirty = true;
    let currentStyle = st.settings.mapStyle;
    let overlayKey = '';
    let heatActs: Awaited<ReturnType<typeof getAllActivities>> | null = null;

    /* ---------- images (textures are generated on demand) ---------- */
    map.on('styleimagemissing', (e) => {
      const img = getTexture(e.id);
      if (img && !map.hasImage(e.id)) map.addImage(e.id, img, { pixelRatio: PIXEL_RATIO[e.id] ?? 1 });
    });

    /* ---------- custom sources & layers ---------- */
    const ensureSources = () => {
      for (const id of CUSTOM_SOURCES) {
        if (map.getSource(id)) continue;
        map.addSource(id, { type: 'geojson', data: EMPTY, lineMetrics: id === 'trail', tolerance: id === FOG_SOURCE || id === EDGE_SOURCE ? 0.2 : 0.375, buffer: 64 });
      }
    };

    const removeOverlay = () => {
      const style = map.getStyle();
      for (const l of style.layers ?? []) {
        if ('source' in l && typeof l.source === 'string' && CUSTOM_SOURCES.includes(l.source)) map.removeLayer(l.id);
      }
    };

    const applyLabelVisibility = () => {
      const s = useAppStore.getState().settings;
      for (const l of map.getStyle().layers ?? []) {
        if (l.id.startsWith('lbl-')) map.setLayoutProperty(l.id, 'visibility', s.showPlaceNames ? 'visible' : 'none');
      }
    };

    const applyOrder = () => {
      const s = useAppStore.getState().settings;
      const layers = map.getStyle().layers ?? [];
      const firstLabel = layers.find((l) => l.id.startsWith('lbl-'))?.id;
      if (s.labelsAboveFog && firstLabel) {
        for (const l of layers) if (l.id.startsWith('fog-')) map.moveLayer(l.id, firstLabel);
      }
    };

    const installOverlay = () => {
      if (!map.isStyleLoaded() && !map.getStyle()) return;
      ensureSources();
      removeOverlay();
      for (const l of overlayLayers()) map.addLayer(l);
      applyOrder();
      applyLabelVisibility();
      pushFog();
      pushLandmarks();
      pushMystery();
      pushTrail();
      void pushHeat(false);
      const s = useAppStore.getState().settings;
      overlayKey = `${effectiveFog()}|${s.hardcore}|${s.heatMode}|${s.labelsAboveFog}|${s.showFriends}|${s.showLandmarks}`;
    };

    map.on('style.load', () => {
      ensureSources();
      installOverlay();
    });

    /* ---------- fog data ---------- */
    const pushFog = () => {
      if (!map.getSource(FOG_SOURCE)) return;
      setSource(map, FOG_SOURCE, geoEngine.getFogData());
      setSource(map, EDGE_SOURCE, geoEngine.getEdgeData());
      if (useAppStore.getState().settings.hardcore) setSource(map, VEIL_SOURCE, geoEngine.getVeilData());
      else setSource(map, VEIL_SOURCE, EMPTY);
      fogDirty = false;
    };
    disposers.push(
      geoEngine.onChange(() => {
        fogDirty = true;
      })
    );

    /* ---------- landmarks ---------- */
    const pushLandmarks = () => {
      const { landmarks, progress } = useAppStore.getState();
      setSource(map, 'landmarks', {
        type: 'FeatureCollection',
        features: landmarks.map((l) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [l.lng, l.lat] },
          properties: { id: l.id, name: l.name, kind: l.kind, discovered: Boolean(progress.discovered[l.id]) }
        }))
      });
    };

    /* ---------- mystery ---------- */
    let mysteryMarker: maplibregl.Marker | null = null;
    const pushMystery = () => {
      const m = useAppStore.getState().mystery;
      setSource(
        map,
        'mystery-area',
        m ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [m.lng, m.lat] }, properties: {} }] } : EMPTY
      );
      if (m) {
        if (!mysteryMarker) {
          const el = document.createElement('div');
          el.className = 'fl-mystery';
          el.innerHTML = '<div class="fl-mystery-ring"></div><div class="fl-mystery-core"><span>?</span></div>';
          mysteryMarker = new maplibregl.Marker({ element: el, pitchAlignment: 'viewport' }).setLngLat([m.lng, m.lat]).addTo(map);
        } else mysteryMarker.setLngLat([m.lng, m.lat]);
      } else if (mysteryMarker) {
        mysteryMarker.remove();
        mysteryMarker = null;
      }
    };

    /* ---------- walk-to target flag ---------- */
    let targetMarker: maplibregl.Marker | null = null;
    const pushWalkTarget = () => {
      const t = useAppStore.getState().simulator.walkTarget;
      if (t) {
        if (!targetMarker) {
          const el = document.createElement('div');
          el.className = 'fl-target';
          el.innerHTML = '<div class="fl-target-ring"></div><div class="fl-target-dot"></div>';
          targetMarker = new maplibregl.Marker({ element: el, pitchAlignment: 'map', rotationAlignment: 'map' });
        }
        targetMarker.setLngLat([t.lng, t.lat]).addTo(map);
      } else if (targetMarker) {
        targetMarker.remove();
        targetMarker = null;
      }
    };

    /* ---------- heat / skyline ---------- */
    const pushHeat = async (reload: boolean) => {
      const mode = useAppStore.getState().settings.heatMode;
      if (mode === 'none') {
        setSource(map, 'heat-points', EMPTY);
        setSource(map, 'heat-lines', EMPTY);
        setSource(map, 'skyline', EMPTY);
        return;
      }
      if (!heatActs || reload) heatActs = await getAllActivities();
      if (mode === 'skyline') setSource(map, 'skyline', skylineHexes(heatActs));
      else {
        setSource(map, 'heat-points', heatPoints(heatActs));
        setSource(map, 'heat-lines', trackLines(heatActs));
      }
    };

    /* ---------- trail ---------- */
    const pushTrail = () => {
      trailDirty = false;
      if (trail.length < 2) {
        setSource(map, 'trail', EMPTY);
        return;
      }
      setSource(map, 'trail', { type: 'Feature', geometry: { type: 'LineString', coordinates: trail }, properties: {} });
    };

    /* ---------- avatar marker ---------- */
    const av = buildAvatarEl();
    av.face.innerHTML = avatarSvg(useAppStore.getState().profile?.avatar ?? 'mia', 'marker');
    const avatarMarker = new maplibregl.Marker({ element: av.root, pitchAlignment: 'viewport', rotationAlignment: 'viewport' })
      .setLngLat([start.lng, start.lat])
      .addTo(map);
    let heading = 0;
    const updateArrow = () => {
      av.arrow.style.transform = `translate(-50%, -50%) rotate(${heading - map.getBearing()}deg) translateY(-38px)`;
    };
    updateArrow();

    disposers.push(
      positionBus.on((e) => {
        avatarMarker.setLngLat([e.pos.lng, e.pos.lat]);
        heading = e.heading;
        updateArrow();
        const last = trail[trail.length - 1];
        if (!last || haversine({ lng: last[0], lat: last[1] }, e.pos) > 3) {
          if (last && haversine({ lng: last[0], lat: last[1] }, e.pos) > 1500) trail = [];
          trail.push([e.pos.lng, e.pos.lat]);
          if (trail.length > 500) trail = trail.slice(-500);
          trailDirty = true;
        }
        const s = useAppStore.getState();
        if (s.follow && !s.replay) {
          if (e.smooth) map.easeTo({ center: [e.pos.lng, e.pos.lat], duration: 900, easing: (t) => t });
          else map.jumpTo({ center: [e.pos.lng, e.pos.lat] });
        }
        friendsSim.setAnchor(e.pos);
      })
    );

    /* ---------- replay marker ---------- */
    let replayMarker: maplibregl.Marker | null = null;
    disposers.push(
      replayBus.on((e) => {
        if (!replayMarker) {
          const el = document.createElement('div');
          el.className = 'fl-replay';
          replayMarker = new maplibregl.Marker({ element: el }).setLngLat([e.pos.lng, e.pos.lat]).addTo(map);
        }
        replayMarker.setLngLat([e.pos.lng, e.pos.lat]);
        map.jumpTo({ center: [e.pos.lng, e.pos.lat] });
      })
    );

    /* ---------- friends ---------- */
    const friendMarkers = new Map<string, maplibregl.Marker>();
    const renderFriends = (friends: LiveFriend[]) => {
      const show = useAppStore.getState().settings.showFriends;
      for (const f of friends) {
        let mk = friendMarkers.get(f.id);
        if (!mk) {
          mk = new maplibregl.Marker({ element: buildFriendEl(f), pitchAlignment: 'viewport' }).setLngLat([f.pos.lng, f.pos.lat]);
          friendMarkers.set(f.id, mk);
        }
        mk.setLngLat([f.pos.lng, f.pos.lat]);
        if (show && !mk.getElement().isConnected) mk.addTo(map);
        if (!show && mk.getElement().isConnected) mk.remove();
      }
      setSource(map, 'friend-trails', {
        type: 'FeatureCollection',
        features: show
          ? friends.filter((f) => f.trail.length > 1).map((f) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: f.trail }, properties: { color: f.color } }))
          : []
      });
    };
    disposers.push(friendsSim.on(renderFriends));
    friendsSim.start(start);

    /* ---------- interaction ---------- */
    map.on('dragstart', () => useAppStore.getState().setFollow(false));
    let lastBearingPush = 0;
    map.on('rotate', () => {
      updateArrow();
      const now = performance.now();
      if (now - lastBearingPush > 80) {
        lastBearingPush = now;
        useAppStore.getState().setMapBearing(map.getBearing());
      }
    });
    map.on('rotateend', () => useAppStore.getState().setMapBearing(map.getBearing()));
    map.on('click', (e) => {
      const hits = map.queryRenderedFeatures(e.point, { layers: ['lm-medal', 'lm-unknown'].filter((id) => map.getLayer(id)) });
      if (hits.length) {
        const p = hits[0].properties as { name: string; kind: string; discovered: boolean };
        useAppStore.getState().toast(p.discovered ? `🏅 ${p.name} · ${p.kind}` : 'Unentdecktes Wahrzeichen – komm auf 50 m heran!', p.discovered ? 'neon' : 'plain');
        return;
      }
      const s = useAppStore.getState();
      if (s.simulator.source === 'sim' && s.simulator.clickToWalk && !s.replay) {
        void walkSimulator.walkTo({ lng: e.lngLat.lng, lat: e.lngLat.lat });
      }
    });
    map.on('error', (e) => {
      // tile/network errors are non-fatal (offline mode); surface everything else during development
      if (import.meta.env.DEV) console.warn('[map]', e.error?.message ?? e);
    });

    /* ---------- frame loop: batched source updates + landmark pulse ---------- */
    let raf = 0;
    let lastTrailPush = 0;
    const loop = (t: number) => {
      if (map.getSource(FOG_SOURCE)) {
        if (fogDirty) pushFog();
        if (trailDirty && t - lastTrailPush > 90) {
          lastTrailPush = t;
          pushTrail();
        }
        if (map.getLayer('lm-pulse')) {
          const k = (t % 1800) / 1800;
          map.setPaintProperty('lm-pulse', 'circle-radius', 12 + k * 22);
          map.setPaintProperty('lm-pulse', 'circle-stroke-opacity', 0.75 * (1 - k));
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    /* ---------- store subscriptions ---------- */
    const unsub = useAppStore.subscribe((s, prev) => {
      if (s.settings.mapStyle !== currentStyle) {
        currentStyle = s.settings.mapStyle;
        map.setStyle(buildStyle(currentStyle), { diff: false });
        return;
      }
      const fog = s.settings.fogStyle === 'dynamic' ? s.resolvedFog : s.settings.fogStyle;
      const key = `${fog}|${s.settings.hardcore}|${s.settings.heatMode}|${s.settings.labelsAboveFog}|${s.settings.showFriends}|${s.settings.showLandmarks}`;
      if (key !== overlayKey && map.getSource(FOG_SOURCE)) installOverlay();
      if (s.settings.showPlaceNames !== prev.settings.showPlaceNames) applyLabelVisibility();
      if (s.landmarks !== prev.landmarks || s.progress.discovered !== prev.progress.discovered) pushLandmarks();
      if (s.mystery !== prev.mystery) pushMystery();
      if (s.simulator.walkTarget !== prev.simulator.walkTarget) pushWalkTarget();
      if (s.activities !== prev.activities) void pushHeat(true);
      if (s.settings.showFriends !== prev.settings.showFriends) renderFriends(friendsSim.friends);
      if (s.profile?.avatar !== prev.profile?.avatar) av.face.innerHTML = avatarSvg(s.profile?.avatar ?? 'mia', 'marker');
      if (s.replay === null && prev.replay !== null && replayMarker) {
        replayMarker.remove();
        replayMarker = null;
        const pos = s.position;
        if (pos) map.flyTo({ center: [pos.lng, pos.lat], duration: 1200 });
      }
      if (s.follow && !prev.follow && s.position) {
        map.easeTo({ center: [s.position.lng, s.position.lat], zoom: Math.max(map.getZoom(), 15.5), pitch: 52, duration: 700 });
      }
    });

    /* ---------- resize ---------- */
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(container.current);

    return () => {
      cancelAnimationFrame(raf);
      unsub();
      disposers.forEach((d) => d());
      ro.disconnect();
      friendsSim.stop();
      friendMarkers.forEach((m) => m.remove());
      setMapInstance(null);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return <div ref={container} className="absolute inset-0 bg-ink" />;
}
