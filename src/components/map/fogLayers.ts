import type { FilterSpecification, LayerSpecification } from 'maplibre-gl';
import type { ResolvedFogStyle } from '../../types';

export const FOG_SOURCE = 'fog-mask';
export const EDGE_SOURCE = 'fog-edges';
export const VEIL_SOURCE = 'fog-veil';

interface FogLook {
  color: string;
  pattern?: string;
  /** opacity per buffer ring: 35 m, 43 m, 51 m (stacked → soft gradient) */
  alphas: [number, number, number];
  feather: { color: string; width: number; blur: number; opacity: number; offset: number };
}

const LOOKS: Record<Exclude<ResolvedFogStyle, 'none'>, FogLook> = {
  plain: {
    color: 'rgb(20,22,28)',
    alphas: [0.3, 0.3, 0.43],
    feather: { color: 'rgb(20,22,28)', width: 14, blur: 12, opacity: 0.35, offset: 2 }
  },
  classic: {
    color: '#3E4038',
    pattern: 'tex-topo',
    alphas: [0.42, 0.5, 0.8],
    feather: { color: '#4A4C42', width: 12, blur: 10, opacity: 0.45, offset: 2 }
  },
  clouds: {
    color: '#E6E9EE',
    pattern: 'tex-clouds',
    alphas: [0.45, 0.5, 0.84],
    feather: { color: '#F1F3F6', width: 18, blur: 14, opacity: 0.55, offset: 4 }
  },
  snow: {
    color: '#EEF4FB',
    pattern: 'tex-snow',
    alphas: [0.45, 0.52, 0.86],
    feather: { color: '#FFFFFF', width: 12, blur: 7, opacity: 0.7, offset: 3 }
  },
  leaves: {
    color: '#8A4B1E',
    pattern: 'tex-leaves',
    alphas: [0.45, 0.52, 0.85],
    feather: { color: '#9C5420', width: 12, blur: 9, opacity: 0.5, offset: 2 }
  }
};

const ring = (r: number): FilterSpecification => ['any', ['==', ['get', 'r'], r], ['==', ['get', 'r'], -1]];
const edge = (r: number): FilterSpecification => ['==', ['get', 'r'], r];

/** Returns the ordered list of fog layers for a style (all geographic → perfectly anchored in 3D). */
export function fogLayers(style: ResolvedFogStyle): LayerSpecification[] {
  if (style === 'none') return [];
  const look = LOOKS[style];
  const layers: LayerSpecification[] = [];
  look.alphas.forEach((a, i) => {
    layers.push({
      id: `fog-fill-${i}`,
      type: 'fill',
      source: FOG_SOURCE,
      filter: ring(i),
      paint: look.pattern
        ? { 'fill-pattern': look.pattern, 'fill-opacity': a, 'fill-antialias': false }
        : { 'fill-color': look.color, 'fill-opacity': a, 'fill-antialias': false }
    });
  });
  // feathered edge on the fully revealed boundary
  layers.push({
    id: 'fog-feather',
    type: 'line',
    source: EDGE_SOURCE,
    filter: edge(0),
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: {
      'line-color': look.feather.color,
      'line-width': look.feather.width,
      'line-blur': look.feather.blur,
      'line-opacity': look.feather.opacity,
      'line-offset': look.feather.offset
    }
  });

  if (style === 'classic') {
    // topographic contour lines hugging the explored paths
    [0, 1, 2].forEach((r) => {
      layers.push({
        id: `fog-contour-${r}`,
        type: 'line',
        source: EDGE_SOURCE,
        filter: edge(r),
        layout: { 'line-join': 'round' },
        paint: { 'line-color': '#B9B79A', 'line-width': r === 0 ? 1.4 : 1, 'line-opacity': 0.75 - r * 0.15, 'line-dasharray': r === 2 ? [3, 2] : [1, 0] }
      });
    });
    [10, 20, 32].forEach((off, k) => {
      layers.push({
        id: `fog-contour-off-${k}`,
        type: 'line',
        source: EDGE_SOURCE,
        filter: edge(2),
        layout: { 'line-join': 'round' },
        paint: { 'line-color': '#A3A186', 'line-width': 0.9, 'line-opacity': 0.5 - k * 0.12, 'line-offset': off }
      });
    });
  }

  if (style === 'clouds') {
    // soft shadow cast by the cloud deck into the revealed "canyons"
    layers.push({
      id: 'fog-cloud-shadow',
      type: 'line',
      source: EDGE_SOURCE,
      filter: edge(0),
      layout: { 'line-join': 'round' },
      paint: { 'line-color': 'rgba(10,14,30,0.55)', 'line-width': 22, 'line-blur': 18, 'line-offset': -11 }
    });
    layers.push({
      id: 'fog-cloud-rim',
      type: 'line',
      source: EDGE_SOURCE,
      filter: edge(1),
      layout: { 'line-join': 'round' },
      paint: { 'line-color': '#FFFFFF', 'line-width': 16, 'line-blur': 12, 'line-opacity': 0.45, 'line-offset': 6 }
    });
  }

  if (style === 'snow') {
    layers.push({
      id: 'fog-snow-shadow',
      type: 'line',
      source: EDGE_SOURCE,
      filter: edge(0),
      layout: { 'line-join': 'round' },
      paint: { 'line-color': 'rgba(70,100,140,0.5)', 'line-width': 10, 'line-blur': 8, 'line-offset': -5 }
    });
    layers.push({
      id: 'fog-snow-drift',
      type: 'line',
      source: EDGE_SOURCE,
      filter: edge(1),
      layout: { 'line-join': 'round' },
      paint: { 'line-color': '#FFFFFF', 'line-width': 7, 'line-blur': 3, 'line-opacity': 0.85, 'line-offset': 2 }
    });
  }

  if (style === 'leaves') {
    layers.push({
      id: 'fog-leaf-shadow',
      type: 'line',
      source: EDGE_SOURCE,
      filter: edge(0),
      layout: { 'line-join': 'round' },
      paint: { 'line-color': 'rgba(40,18,6,0.5)', 'line-width': 10, 'line-blur': 9, 'line-offset': -4 }
    });
    layers.push({
      id: 'fog-leaf-scatter',
      type: 'symbol',
      source: EDGE_SOURCE,
      filter: edge(0),
      minzoom: 14,
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 34,
        'icon-image': ['concat', 'leaf-', ['to-string', ['get', 'i']]],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.45, 18, 0.9],
        'icon-rotation-alignment': 'map',
        'icon-pitch-alignment': 'map',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-offset': [0, 10],
        'icon-rotate': ['*', ['get', 'i'], 47]
      }
    });
  }
  return layers;
}

/** Hardcore regrow veil (paths older than 180 days). */
export function veilLayer(style: ResolvedFogStyle): LayerSpecification {
  const look = style === 'none' ? LOOKS.plain : LOOKS[style];
  return {
    id: 'fog-veil',
    type: 'fill',
    source: VEIL_SOURCE,
    paint: look.pattern
      ? { 'fill-pattern': look.pattern, 'fill-opacity': 0.45 }
      : { 'fill-color': look.color, 'fill-opacity': 0.45 }
  };
}

export const FOG_LAYER_PREFIX = 'fog-';
