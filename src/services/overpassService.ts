import { area as turfArea, bbox as turfBbox, booleanPointInPolygon, point as turfPoint, simplify } from '@turf/turf';
import type { Feature, MultiPolygon, Polygon, Position } from 'geojson';
import { destination, haversine, hashString, seededRandom } from '../lib/geo';
import type { District, Landmark, LngLat } from '../types';
import { cacheGet, cacheSet } from './storageService';

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const WEEK = 7 * 86_400_000;

async function overpass<T>(query: string, timeoutMs = 25_000): Promise<T> {
  let lastErr: unknown = null;
  for (const url of ENDPOINTS) {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        body: new URLSearchParams({ data: query }),
        signal: ctrl.signal
      });
      if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (e) {
      lastErr = e;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Overpass nicht erreichbar');
}

/* ------------------------------------------- Wahrzeichen ------------------------------------------ */

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  members?: { type: string; role: string; geometry?: { lat: number; lon: number }[] }[];
}

function kindOf(tags: Record<string, string>): string {
  if (tags.tourism === 'museum') return 'Museum';
  if (tags.tourism === 'viewpoint') return 'Aussichtspunkt';
  if (tags.historic === 'castle') return 'Schloss';
  if (tags.historic === 'monument') return 'Denkmal';
  if (tags.historic === 'memorial') return 'Gedenkstätte';
  if (tags.historic === 'city_gate') return 'Stadttor';
  if (tags.man_made === 'tower' || tags.historic === 'tower') return 'Turm';
  if (tags.man_made === 'lighthouse') return 'Leuchtturm';
  if (tags.man_made === 'windmill') return 'Windmühle';
  if (tags.leisure === 'park') return 'Park';
  if (tags.tourism === 'artwork') return 'Kunstwerk';
  if (tags.historic) return 'Historisches Gebäude';
  return 'Sehenswürdigkeit';
}

function score(tags: Record<string, string>): number {
  let s = 0;
  if (tags.wikidata) s += 3;
  if (tags.wikipedia) s += 2;
  if (tags.tourism === 'attraction') s += 2;
  if (tags.tourism === 'museum') s += 2;
  if (tags.historic === 'castle' || tags.historic === 'monument') s += 2;
  if (tags.man_made === 'tower') s += 1;
  if (tags['name:en']) s += 1;
  return s;
}

export async function fetchLandmarks(center: LngLat): Promise<Landmark[]> {
  const { lat, lng } = center;
  const a = `(around:10000,${lat.toFixed(5)},${lng.toFixed(5)})`;
  const q = `[out:json][timeout:25];
(
  node["tourism"~"^(attraction|museum|viewpoint)$"]["name"]${a};
  way["tourism"~"^(attraction|museum)$"]["name"]${a};
  node["historic"~"^(monument|castle|city_gate|tower)$"]["name"]${a};
  way["historic"~"^(monument|castle|city_gate)$"]["name"]${a};
  node["historic"="memorial"]["name"]["wikidata"]${a};
  node["tourism"="artwork"]["name"]["wikidata"]${a};
  node["man_made"~"^(tower|lighthouse|windmill)$"]["name"]${a};
  way["man_made"~"^(tower|lighthouse|windmill)$"]["name"]${a};
  way["leisure"="park"]["name"]["wikidata"]${a};
);
out center tags 600;`;
  const json = await overpass<{ elements: OverpassElement[] }>(q);
  const items = json.elements
    .map((e) => {
      const c = e.center ?? (e.lat !== undefined && e.lon !== undefined ? { lat: e.lat, lon: e.lon } : null);
      if (!c || !e.tags?.name) return null;
      const tags = e.tags;
      return {
        lm: {
          id: `osm-${e.type[0]}${e.id}`,
          name: tags['name:de'] ?? tags.name,
          kind: kindOf(tags),
          lat: c.lat,
          lng: c.lon
        } as Landmark,
        s: score(tags)
      };
    })
    .filter((x): x is { lm: Landmark; s: number } => x !== null);
  // de-duplicate names nearby, keep best scoring, cap at 260
  items.sort((x, y) => y.s - x.s);
  const out: Landmark[] = [];
  for (const it of items) {
    if (out.some((o) => o.name === it.lm.name && haversine(o, it.lm) < 300)) continue;
    out.push(it.lm);
    if (out.length >= 260) break;
  }
  return out;
}

/** Built-in offline dataset for the default demo city (Berlin). */
export const BERLIN_LANDMARKS: Landmark[] = [
  ['Brandenburger Tor', 'Stadttor', 52.516275, 13.377704],
  ['Reichstagsgebäude', 'Historisches Gebäude', 52.518623, 13.376198],
  ['Berliner Fernsehturm', 'Turm', 52.520815, 13.409419],
  ['Berliner Dom', 'Historisches Gebäude', 52.519066, 13.401058],
  ['Altes Museum', 'Museum', 52.5195, 13.3985],
  ['Pergamonmuseum', 'Museum', 52.521183, 13.396912],
  ['Gendarmenmarkt', 'Sehenswürdigkeit', 52.513611, 13.392778],
  ['Checkpoint Charlie', 'Gedenkstätte', 52.507538, 13.390386],
  ['Denkmal für die ermordeten Juden Europas', 'Denkmal', 52.513889, 13.378889],
  ['Potsdamer Platz', 'Sehenswürdigkeit', 52.509663, 13.376481],
  ['Siegessäule', 'Denkmal', 52.514543, 13.350119],
  ['Schloss Bellevue', 'Schloss', 52.5175, 13.353333],
  ['Rotes Rathaus', 'Historisches Gebäude', 52.518517, 13.408333],
  ['Weltzeituhr', 'Sehenswürdigkeit', 52.521389, 13.413333],
  ['Neptunbrunnen', 'Denkmal', 52.519167, 13.406111],
  ['Nikolaikirche', 'Historisches Gebäude', 52.516944, 13.407222],
  ['Humboldt Forum', 'Museum', 52.517222, 13.4025],
  ['Bebelplatz', 'Gedenkstätte', 52.516389, 13.394167],
  ['Hackesche Höfe', 'Sehenswürdigkeit', 52.524167, 13.402222],
  ['Neue Synagoge', 'Historisches Gebäude', 52.524722, 13.394444],
  ['East Side Gallery', 'Kunstwerk', 52.505, 13.439722],
  ['Oberbaumbrücke', 'Historisches Gebäude', 52.501944, 13.445556],
  ['Kaiser-Wilhelm-Gedächtniskirche', 'Historisches Gebäude', 52.504722, 13.335],
  ['Großer Tiergarten', 'Park', 52.5135, 13.36],
  ['Mauerpark', 'Park', 52.543333, 13.4025],
  ['Gedenkstätte Berliner Mauer', 'Gedenkstätte', 52.535278, 13.39],
  ['Tempelhofer Feld', 'Park', 52.473056, 13.403889],
  ['Schloss Charlottenburg', 'Schloss', 52.520833, 13.295833],
  ['Berliner Philharmonie', 'Sehenswürdigkeit', 52.509722, 13.369722],
  ['Topographie des Terrors', 'Museum', 52.506667, 13.383889],
  ['Jüdisches Museum Berlin', 'Museum', 52.502222, 13.394722],
  ['Deutsches Technikmuseum', 'Museum', 52.498611, 13.3775],
  ['Nationaldenkmal Kreuzberg', 'Denkmal', 52.487778, 13.381944],
  ['Volkspark Friedrichshain', 'Park', 52.528333, 13.433333],
  ['Sowjetisches Ehrenmal Treptow', 'Gedenkstätte', 52.486667, 13.471944],
  ['Berlin Hauptbahnhof', 'Sehenswürdigkeit', 52.525084, 13.369402],
  ['Bundeskanzleramt', 'Historisches Gebäude', 52.520278, 13.369167],
  ['Haus der Kulturen der Welt', 'Sehenswürdigkeit', 52.518611, 13.364722],
  ['Friedrichstadt-Palast', 'Sehenswürdigkeit', 52.523611, 13.388611],
  ['St.-Hedwigs-Kathedrale', 'Historisches Gebäude', 52.515833, 13.394722]
].map(([name, kind, lat, lng]) => ({
  id: `berlin-${hashString(name as string).toString(36)}`,
  name: name as string,
  kind: kind as string,
  lat: lat as number,
  lng: lng as number
}));

export const BERLIN_CENTER: LngLat = { lng: 13.3889, lat: 52.517 };

function fallbackLandmarks(center: LngLat): Landmark[] {
  if (haversine(center, BERLIN_CENTER) < 25_000) return BERLIN_LANDMARKS;
  // Offline elsewhere: deterministic "Entdeckerpunkte" so the game stays playable until Overpass is reachable.
  const rnd = seededRandom(hashString(`${center.lat.toFixed(2)},${center.lng.toFixed(2)}`));
  const out: Landmark[] = [];
  for (let i = 0; i < 24; i++) {
    const p = destination(center, 300 + rnd() * 4500, rnd() * 360);
    out.push({ id: `gen-${i}-${center.lat.toFixed(2)}-${center.lng.toFixed(2)}`, name: `Entdeckerpunkt ${i + 1}`, kind: 'Entdeckerpunkt', ...p });
  }
  return out;
}

export interface LoadResult<T> {
  data: T;
  source: 'cache' | 'network' | 'offline';
}

export async function loadLandmarks(center: LngLat): Promise<LoadResult<Landmark[]>> {
  const key = `lm:${center.lat.toFixed(2)},${center.lng.toFixed(2)}`;
  const cached = await cacheGet<Landmark[]>(key, WEEK);
  if (cached && cached.length) return { data: cached, source: 'cache' };
  try {
    const net = await fetchLandmarks(center);
    if (net.length) {
      await cacheSet(key, net);
      return { data: net, source: 'network' };
    }
  } catch {
    /* fall through to offline */
  }
  return { data: fallbackLandmarks(center), source: 'offline' };
}

/* ------------------------------------------- Stadtteile ------------------------------------------- */

function sameCoord(a: Position, b: Position) {
  return Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
}

/** Joins OSM way fragments into closed rings. */
export function assembleRings(ways: Position[][]): Position[][] {
  const pool = ways.filter((w) => w.length >= 2).map((w) => w.slice());
  const rings: Position[][] = [];
  while (pool.length) {
    let cur = pool.shift() as Position[];
    let guard = 0;
    while (!sameCoord(cur[0], cur[cur.length - 1]) && guard++ < 2000) {
      const end = cur[cur.length - 1];
      const idx = pool.findIndex((w) => sameCoord(w[0], end) || sameCoord(w[w.length - 1], end));
      if (idx === -1) break;
      const w = pool.splice(idx, 1)[0];
      cur = sameCoord(w[0], end) ? cur.concat(w.slice(1)) : cur.concat(w.slice(0, -1).reverse());
    }
    if (sameCoord(cur[0], cur[cur.length - 1]) && cur.length >= 4) rings.push(cur);
  }
  return rings;
}

function relationToGeometry(el: OverpassElement): Polygon | MultiPolygon | null {
  const outers: Position[][] = [];
  const inners: Position[][] = [];
  for (const m of el.members ?? []) {
    if (m.type !== 'way' || !m.geometry) continue;
    const coords = m.geometry.map((g) => [g.lon, g.lat] as Position);
    (m.role === 'inner' ? inners : outers).push(coords);
  }
  const outerRings = assembleRings(outers);
  if (!outerRings.length) return null;
  const innerRings = assembleRings(inners);
  const polys: Position[][][] = outerRings.map((o) => [o]);
  for (const inner of innerRings) {
    const target = polys.find((p) => booleanPointInPolygon(turfPoint(inner[0]), { type: 'Polygon', coordinates: [p[0]] }));
    if (target) target.push(inner);
  }
  return polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : { type: 'MultiPolygon', coordinates: polys };
}

function makeDistrict(id: string, name: string, geometry: Polygon | MultiPolygon, generated: boolean): District {
  const f: Feature<Polygon | MultiPolygon> = { type: 'Feature', geometry, properties: {} };
  const simple = simplify(f, { tolerance: 0.00008, highQuality: false }) as Feature<Polygon | MultiPolygon>;
  const bb = turfBbox(simple);
  return {
    id,
    name,
    geometry: simple.geometry,
    areaM2: turfArea(simple),
    bbox: [bb[0], bb[1], bb[2], bb[3]],
    generated
  };
}

export async function fetchDistricts(center: LngLat): Promise<District[]> {
  const q = `[out:json][timeout:25];
relation["boundary"="administrative"]["admin_level"~"^(9|10)$"](around:3500,${center.lat.toFixed(5)},${center.lng.toFixed(5)});
out geom;`;
  const json = await overpass<{ elements: OverpassElement[] }>(q, 30_000);
  const out: District[] = [];
  for (const el of json.elements) {
    if (el.type !== 'relation' || !el.tags?.name) continue;
    const g = relationToGeometry(el);
    if (!g) continue;
    const d = makeDistrict(`osm-r${el.id}`, el.tags['name:de'] ?? el.tags.name, g, false);
    if (d.areaM2 > 60_000_000 || d.areaM2 < 50_000) continue;
    out.push(d);
  }
  // prefer the finer admin level if both exist: drop districts that fully contain several others
  out.sort((a, b) => a.areaM2 - b.areaM2);
  return out.slice(0, 16);
}

/** Generated sectors: centre + 6 surrounding "Kieze" (fallback without network). */
export function generateDistricts(center: LngLat): District[] {
  const names = ['Nordstadt', 'Nordost-Kiez', 'Südost-Kiez', 'Südstadt', 'Südwest-Kiez', 'Nordwest-Kiez'];
  const inner = 650;
  const outer = 1900;
  const res: District[] = [];
  const circle: Position[] = [];
  for (let i = 0; i <= 36; i++) {
    const p = destination(center, inner, (i / 36) * 360);
    circle.push([p.lng, p.lat]);
  }
  res.push(makeDistrict('gen-zentrum', 'Zentrum', { type: 'Polygon', coordinates: [circle.slice().reverse()] }, true));
  names.forEach((name, k) => {
    const start = -30 + k * 60;
    const ring: Position[] = [];
    for (let i = 0; i <= 10; i++) {
      const p = destination(center, outer, start + (i / 10) * 60);
      ring.push([p.lng, p.lat]);
    }
    for (let i = 10; i >= 0; i--) {
      const p = destination(center, inner, start + (i / 10) * 60);
      ring.push([p.lng, p.lat]);
    }
    ring.push(ring[0]);
    // ensure counter-clockwise orientation (outer ring)
    res.push(makeDistrict(`gen-${k}`, name, { type: 'Polygon', coordinates: [ring.reverse()] }, true));
  });
  return res;
}

export async function loadDistricts(center: LngLat): Promise<LoadResult<District[]>> {
  const key = `districts:${center.lat.toFixed(2)},${center.lng.toFixed(2)}`;
  const cached = await cacheGet<District[]>(key, 4 * WEEK);
  if (cached && cached.length) return { data: cached, source: 'cache' };
  try {
    const net = await fetchDistricts(center);
    if (net.length >= 2) {
      await cacheSet(key, net);
      return { data: net, source: 'network' };
    }
  } catch {
    /* fall back to generated sectors */
  }
  return { data: generateDistricts(center), source: 'offline' };
}
