import type {
  ExpressionSpecification,
  LayerSpecification,
  StyleSpecification
} from 'maplibre-gl';
import type { MapStyleId } from '../../types';

/**
 * Hand-built MapLibre styles on top of the free OpenFreeMap vector tiles (OpenMapTiles schema)
 * and Esri World Imagery. No API key required.
 */

const OMT = 'openmaptiles';
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const FONT_REG = ['Noto Sans Regular'];
const FONT_BOLD = ['Noto Sans Bold'];
const NAME: ExpressionSpecification = ['coalesce', ['get', 'name:de'], ['get', 'name']];

export interface Palette {
  bg: string;
  bgPattern?: string;
  residential: string;
  park: string;
  parkPattern?: string;
  wood: string;
  water: string;
  waterLine: string;
  path: string;
  minor: string;
  major: string;
  motorway: string;
  casing: string;
  roadGlow?: string;
  rail: string;
  building: string;
  buildingTop: ExpressionSpecification | string;
  buildingOpacity: number;
  label: string;
  labelHalo: string;
  placeLabel: string;
  waterLabel: string;
  light: { color: string; intensity: number };
  sky: { sky: string; horizon: string; fog: string };
}

export const PALETTES: Record<Exclude<MapStyleId, 'satellite'>, Palette> = {
  standard: {
    bg: '#0E1016',
    residential: '#12141B',
    park: '#0F1A14',
    wood: '#0D1712',
    water: '#0A1622',
    waterLine: '#0F2232',
    path: '#2A2D36',
    minor: '#3A3628',
    major: '#8A6A2A',
    motorway: '#C98A2E',
    casing: '#07080B',
    roadGlow: 'rgba(255,170,60,0.35)',
    rail: '#2B2F3A',
    building: '#1C1F28',
    buildingTop: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#1B1E27', 40, '#262A36', 120, '#323849'],
    buildingOpacity: 0.92,
    label: '#A9B0C0',
    labelHalo: '#0B0C10',
    placeLabel: '#E6E9F2',
    waterLabel: '#4D7799',
    light: { color: '#FFD9A0', intensity: 0.35 },
    sky: { sky: '#0B0C10', horizon: '#1B1F2B', fog: '#0B0C10' }
  },
  day: {
    bg: '#F2EFE9',
    residential: '#ECE7DE',
    park: '#CFE8B4',
    wood: '#B9DB9C',
    water: '#A9D3E6',
    waterLine: '#8EC3DB',
    path: '#D9D2C5',
    minor: '#FFFFFF',
    major: '#FFE7A8',
    motorway: '#FFC777',
    casing: '#CFC6B6',
    rail: '#B8B2A7',
    building: '#E3DDD2',
    buildingTop: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#E7E1D6', 60, '#D8D0C2'],
    buildingOpacity: 0.95,
    label: '#4A4F5C',
    labelHalo: '#FFFFFF',
    placeLabel: '#1F232B',
    waterLabel: '#3E7FA3',
    light: { color: '#FFFFFF', intensity: 0.4 },
    sky: { sky: '#BFE3FF', horizon: '#F4F1EA', fog: '#EDEBE4' }
  },
  palm: {
    bg: '#1B1240',
    residential: '#22174F',
    park: '#1F4E5A',
    wood: '#1A4450',
    water: '#18B7C2',
    waterLine: '#5EE7EE',
    path: '#5B3E8C',
    minor: '#FF8A80',
    major: '#FF6F61',
    motorway: '#FFB199',
    casing: '#120B2E',
    roadGlow: 'rgba(255,111,97,0.45)',
    rail: '#7B5EC6',
    building: '#3A2470',
    buildingTop: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#4B2C83', 30, '#8E4FB5', 90, '#FF9EC4'],
    buildingOpacity: 0.9,
    label: '#7FF3F0',
    labelHalo: '#1B1240',
    placeLabel: '#FFD1E6',
    waterLabel: '#E0FFFF',
    light: { color: '#FFB3D9', intensity: 0.45 },
    sky: { sky: '#2A1660', horizon: '#FF7AA2', fog: '#3B1D6E' }
  },
  toy: {
    bg: '#3FA34D',
    bgPattern: 'tex-studs',
    residential: '#57B861',
    park: '#2E8B3E',
    wood: '#24733A',
    water: '#1E88E5',
    waterLine: '#64B5F6',
    path: '#F5F0E1',
    minor: '#ECE6D6',
    major: '#FFD600',
    motorway: '#FF6D00',
    casing: '#555555',
    rail: '#6D4C41',
    building: '#E53935',
    buildingTop: [
      'match',
      ['%', ['to-number', ['coalesce', ['get', 'render_height'], 6]], 4],
      0, '#E53935',
      1, '#1E88E5',
      2, '#FDD835',
      '#FAFAFA'
    ],
    buildingOpacity: 1,
    label: '#1D1D1D',
    labelHalo: '#FFFFFF',
    placeLabel: '#111111',
    waterLabel: '#0D47A1',
    light: { color: '#FFFFFF', intensity: 0.55 },
    sky: { sky: '#8FD3FF', horizon: '#FFFFFF', fog: '#CDEBFF' }
  }
};

function roadWidth(base: number): ExpressionSpecification {
  return ['interpolate', ['exponential', 1.5], ['zoom'], 12, base * 0.4, 15, base * 1.6, 18, base * 6];
}

function labelLayers(p: Pick<Palette, 'label' | 'labelHalo' | 'placeLabel' | 'waterLabel'>): LayerSpecification[] {
  return [
    {
      id: 'lbl-water',
      type: 'symbol',
      source: OMT,
      'source-layer': 'water_name',
      layout: { 'text-field': NAME, 'text-font': FONT_REG, 'text-size': 12, 'text-letter-spacing': 0.1 },
      paint: { 'text-color': p.waterLabel, 'text-halo-color': p.labelHalo, 'text-halo-width': 1.2 }
    },
    {
      id: 'lbl-road',
      type: 'symbol',
      source: OMT,
      'source-layer': 'transportation_name',
      minzoom: 14,
      layout: {
        'symbol-placement': 'line',
        'text-field': NAME,
        'text-font': FONT_REG,
        'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10, 18, 14],
        'text-rotation-alignment': 'map',
        'text-pitch-alignment': 'viewport'
      },
      paint: { 'text-color': p.label, 'text-halo-color': p.labelHalo, 'text-halo-width': 1.4 }
    },
    {
      id: 'lbl-place-minor',
      type: 'symbol',
      source: OMT,
      'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood', 'village', 'hamlet']]],
      layout: {
        'text-field': ['upcase', NAME] as unknown as ExpressionSpecification,
        'text-font': FONT_BOLD,
        'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 16, 14],
        'text-letter-spacing': 0.18,
        'text-max-width': 8
      },
      paint: { 'text-color': p.placeLabel, 'text-halo-color': p.labelHalo, 'text-halo-width': 1.6, 'text-opacity': 0.85 }
    },
    {
      id: 'lbl-place-major',
      type: 'symbol',
      source: OMT,
      'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
      layout: {
        'text-field': ['upcase', NAME] as unknown as ExpressionSpecification,
        'text-font': FONT_BOLD,
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 13, 14, 20],
        'text-letter-spacing': 0.2
      },
      paint: { 'text-color': p.placeLabel, 'text-halo-color': p.labelHalo, 'text-halo-width': 2 }
    }
  ];
}

function vectorLayers(id: Exclude<MapStyleId, 'satellite'>): LayerSpecification[] {
  const p = PALETTES[id];
  const layers: LayerSpecification[] = [
    p.bgPattern
      ? { id: 'bg', type: 'background', paint: { 'background-pattern': p.bgPattern } }
      : { id: 'bg', type: 'background', paint: { 'background-color': p.bg } },
    {
      id: 'landuse-res',
      type: 'fill',
      source: OMT,
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood', 'commercial', 'retail']]],
      paint: { 'fill-color': p.residential, 'fill-opacity': id === 'toy' ? 0.55 : 1 }
    },
    {
      id: 'park',
      type: 'fill',
      source: OMT,
      'source-layer': 'park',
      paint: { 'fill-color': p.park }
    },
    {
      id: 'landcover',
      type: 'fill',
      source: OMT,
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood', 'farmland']]],
      paint: { 'fill-color': ['match', ['get', 'class'], 'wood', p.wood, p.park], 'fill-opacity': 0.9 }
    },
    {
      id: 'water',
      type: 'fill',
      source: OMT,
      'source-layer': 'water',
      paint: { 'fill-color': p.water }
    },
    {
      id: 'waterway',
      type: 'line',
      source: OMT,
      'source-layer': 'waterway',
      paint: { 'line-color': p.waterLine, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 18, 4] }
    },
    {
      id: 'road-path',
      type: 'line',
      source: OMT,
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['path', 'track']]],
      minzoom: 14,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.path, 'line-width': roadWidth(0.8), 'line-dasharray': [1.5, 1] }
    },
    {
      id: 'road-casing',
      type: 'line',
      source: OMT,
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.casing, 'line-width': roadWidth(2.6), 'line-opacity': id === 'standard' ? 0.8 : 1 }
    }
  ];
  if (p.roadGlow) {
    layers.push({
      id: 'road-glow',
      type: 'line',
      source: OMT,
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['tertiary', 'secondary', 'primary', 'trunk', 'motorway']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.roadGlow, 'line-width': roadWidth(6), 'line-blur': roadWidth(5) }
    });
  }
  layers.push(
    {
      id: 'road-minor',
      type: 'line',
      source: OMT,
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['minor', 'service']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.minor, 'line-width': roadWidth(1.6) }
    },
    {
      id: 'road-major',
      type: 'line',
      source: OMT,
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['tertiary', 'secondary', 'primary', 'trunk']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.major, 'line-width': roadWidth(2.2) }
    },
    {
      id: 'road-motorway',
      type: 'line',
      source: OMT,
      'source-layer': 'transportation',
      filter: ['==', ['get', 'class'], 'motorway'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.motorway, 'line-width': roadWidth(2.8) }
    },
    {
      id: 'rail',
      type: 'line',
      source: OMT,
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['rail', 'transit']]],
      paint: { 'line-color': p.rail, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 18, 2.5], 'line-dasharray': [3, 2] }
    },
    {
      id: 'base-buildings-3d',
      type: 'fill-extrusion',
      source: OMT,
      'source-layer': 'building',
      minzoom: 13,
      paint: {
        'fill-extrusion-color': p.buildingTop as ExpressionSpecification,
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, ['coalesce', ['get', 'render_height'], 8]],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': p.buildingOpacity,
        'fill-extrusion-vertical-gradient': true
      }
    },
    ...labelLayers(p)
  );
  return layers;
}

function satelliteLayers(): LayerSpecification[] {
  return [
    { id: 'bg', type: 'background', paint: { 'background-color': '#0B0C10' } },
    { id: 'sat', type: 'raster', source: 'esri', paint: { 'raster-saturation': -0.05, 'raster-contrast': 0.08 } },
    {
      id: 'road-major',
      type: 'line',
      source: OMT,
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['secondary', 'primary', 'trunk', 'motorway']]],
      paint: { 'line-color': 'rgba(255,255,255,0.35)', 'line-width': roadWidth(1.2) }
    },
    ...labelLayers({ label: '#FFFFFF', labelHalo: 'rgba(0,0,0,0.85)', placeLabel: '#FFFFFF', waterLabel: '#BFE6FF' })
  ];
}

export function buildStyle(id: MapStyleId): StyleSpecification {
  const sources: StyleSpecification['sources'] = {
    [OMT]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenFreeMap © OpenMapTiles © OpenStreetMap' }
  };
  if (id === 'satellite') {
    sources.esri = {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Bilder © Esri, Maxar, Earthstar Geographics'
    };
  }
  const pal = id === 'satellite' ? null : PALETTES[id];
  return {
    version: 8,
    name: `fogline-${id}`,
    glyphs: GLYPHS,
    sources,
    light: pal ? { anchor: 'viewport', color: pal.light.color, intensity: pal.light.intensity, position: [1.3, 210, 30] } : undefined,
    sky: pal
      ? {
          'sky-color': pal.sky.sky,
          'horizon-color': pal.sky.horizon,
          'fog-color': pal.sky.fog,
          'sky-horizon-blend': 0.6,
          'horizon-fog-blend': 0.6,
          'fog-ground-blend': 0.4
        }
      : { 'sky-color': '#0B0C10', 'horizon-color': '#2A3140', 'fog-color': '#0B0C10' },
    layers: id === 'satellite' ? satelliteLayers() : vectorLayers(id)
  };
}

export const MAP_STYLE_META: { id: MapStyleId; name: string; desc: string; colors: [string, string, string] }[] = [
  { id: 'standard', name: 'Standard', desc: 'Nachtkarte mit beleuchteten Straßen', colors: ['#0E1016', '#C98A2E', '#262A36'] },
  { id: 'satellite', name: 'Satellit', desc: 'Hochauflösende Luftbilder', colors: ['#2F4A2A', '#6B7A55', '#1C2A3A'] },
  { id: 'day', name: 'Tag', desc: 'Helle Tageslicht-Stadtkarte', colors: ['#F2EFE9', '#A9D3E6', '#CFE8B4'] },
  { id: 'palm', name: 'Palmenbucht', desc: '80er-Synthwave in Türkis & Koralle', colors: ['#1B1240', '#18B7C2', '#FF6F61'] },
  { id: 'toy', name: 'Spielzeugwelt', desc: 'Noppensteine in Primärfarben', colors: ['#3FA34D', '#E53935', '#FDD835'] }
];
