import {
  area as turfArea,
  bboxClip,
  bboxPolygon,
  booleanPointInPolygon,
  difference,
  featureCollection,
  intersect,
  multiLineString,
  point as turfPoint,
  polygon as turfPolygon,
  union
} from '@turf/turf';
import type { BBox, Feature, FeatureCollection, MultiLineString, MultiPolygon, Polygon, Position } from 'geojson';
import { capsuleRing, haversine, lngLatToTile, ringBBox, tileToBBox } from '../lib/geo';
import type { LngLat, StoredPoint } from '../types';

/**
 * FOG ENGINE
 * ----------
 * Explored territory is the union of "capsules" (buffered GPS segments). We keep three
 * staggered buffer radii (35 m = fully revealed, 43 m / 51 m = soft fringe). The fog is
 * rendered as real geographic polygons: (world − explored) per radius, so the mask stays
 * perfectly anchored when the 3D camera pans, zooms, rotates or pitches.
 *
 * For 60 fps the geometry is partitioned into Web-Mercator z15 tiles: every new capsule is
 * merged only into the tiles it touches, so union cost stays local and bounded.
 */

export const RADII = [35, 43, 51] as const;
const TILE_Z = 16;
const WORLD: Position[] = [
  [-180, -85],
  [180, -85],
  [180, 85],
  [-180, 85],
  [-180, -85]
];

type PolyF = Feature<Polygon | MultiPolygon>;

interface Tile {
  key: string;
  bbox: BBox;
  box: Feature<Polygon>;
  U: (PolyF | null)[];
  pending: Feature<Polygon>[][];
  stale: PolyF | null;
  stalePending: Feature<Polygon>[];
  fog: (PolyF | null)[];
  lines: (Feature<MultiLineString> | null)[];
  veil: PolyF | null;
  clipped: PolyF | null;
  area: number;
  dirty: boolean;
}

export interface EngineChange {
  areaDelta: number;
  totalArea: number;
  rebuilt: boolean;
}

export interface SerializedTile {
  key: string;
  U: ((Polygon | MultiPolygon) | null)[];
  stale: (Polygon | MultiPolygon) | null;
}

function safeUnion(list: PolyF[]): PolyF | null {
  if (list.length === 0) return null;
  if (list.length === 1) return list[0];
  if (list.length > 24) {
    // balanced tree merge keeps intermediate polygons small (much faster than one huge sweep)
    const merged: PolyF[] = [];
    for (let i = 0; i < list.length; i += 12) {
      const part = safeUnion(list.slice(i, i + 12));
      if (part) merged.push(part);
    }
    return safeUnion(merged);
  }
  try {
    return union(featureCollection(list)) as PolyF | null;
  } catch {
    // Degenerate input: merge one by one and skip offenders.
    let acc: PolyF | null = list[0];
    for (let i = 1; i < list.length; i++) {
      try {
        acc = acc ? (union(featureCollection([acc, list[i]])) as PolyF | null) : list[i];
      } catch {
        /* skip invalid capsule */
      }
    }
    return acc;
  }
}

function safeDifference(a: PolyF, b: PolyF | null): PolyF | null {
  if (!b) return a;
  try {
    return difference(featureCollection([a, b])) as PolyF | null;
  } catch {
    return a;
  }
}

function safeIntersect(a: PolyF | null, b: PolyF | null): PolyF | null {
  if (!a || !b) return null;
  try {
    return intersect(featureCollection([a, b])) as PolyF | null;
  } catch {
    return null;
  }
}

function ringsOf(f: PolyF): Position[][] {
  const g = f.geometry;
  if (g.type === 'Polygon') return g.coordinates;
  return g.coordinates.flat();
}

/** Douglas–Peucker in a local metric plane. */
function simplifyRun(pts: StoredPoint[], tolM: number): StoredPoint[] {
  const lat0 = (pts[0].lat * Math.PI) / 180;
  const kx = 111_320 * Math.cos(lat0);
  const ky = 110_540;
  const xy = pts.map((p) => [p.lng * kx, p.lat * ky]);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [i0, i1] = stack.pop() as [number, number];
    const [ax, ay] = xy[i0];
    const [bx, by] = xy[i1];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-9;
    let maxD = 0, idx = -1;
    for (let i = i0 + 1; i < i1; i++) {
      const t = Math.max(0, Math.min(1, ((xy[i][0] - ax) * dx + (xy[i][1] - ay) * dy) / len2));
      const d = Math.hypot(xy[i][0] - ax - t * dx, xy[i][1] - ay - t * dy);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (idx !== -1 && maxD > tolM) {
      keep[idx] = 1;
      stack.push([i0, idx], [idx, i1]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

export class GeoEngine {
  private tiles = new Map<string, Tile>();
  private outside: PolyF | null = turfPolygon([WORLD]) as PolyF;
  private outsideDirty = false;
  private listeners = new Set<(c: EngineChange) => void>();
  private flushTimer: number | null = null;
  private dirty = new Set<Tile>();
  totalArea = 0;
  version = 0;

  onChange(fn: (c: EngineChange) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(c: EngineChange) {
    this.version++;
    this.listeners.forEach((l) => l(c));
  }

  private tile(x: number, y: number): Tile {
    const key = `${x}/${y}`;
    let t = this.tiles.get(key);
    if (!t) {
      const bbox = tileToBBox(x, y, TILE_Z) as BBox;
      t = {
        key,
        bbox,
        box: bboxPolygon(bbox) as Feature<Polygon>,
        U: RADII.map(() => null),
        pending: RADII.map(() => []),
        stale: null,
        stalePending: [],
        fog: RADII.map(() => null),
        lines: RADII.map(() => null),
        veil: null,
        clipped: null,
        area: 0,
        dirty: false
      };
      this.tiles.set(key, t);
      this.outsideDirty = true;
    }
    return t;
  }

  private tilesFor(bbox: [number, number, number, number]): Tile[] {
    const [x0, y1] = lngLatToTile(bbox[0], bbox[1], TILE_Z);
    const [x1, y0] = lngLatToTile(bbox[2], bbox[3], TILE_Z);
    const out: Tile[] = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push(this.tile(x, y));
    return out;
  }

  /**
   * Adds a revealed corridor from a to b (a may be null → circle around b).
   * fresh = false marks segments older than the hardcore regrow threshold.
   */
  addSegment(a: LngLat | null, b: LngLat, fresh = true, bonusM = 0) {
    RADII.forEach((r, ri) => {
      if (!fresh && ri > 0) return;
      const ring = capsuleRing(a ?? b, a ? b : null, r + bonusM);
      const poly = turfPolygon([ring]) as Feature<Polygon>;
      for (const t of this.tilesFor(ringBBox(ring))) {
        if (fresh) t.pending[ri].push(poly);
        else t.stalePending.push(poly);
        this.dirty.add(t);
      }
    });
    this.scheduleFlush();
  }

  private scheduleFlush() {
    if (this.flushTimer !== null) return;
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null;
      this.flush();
    }, 150);
  }

  private recomputeTile(t: Tile) {
    RADII.forEach((_r, ri) => {
      if (t.pending[ri].length) {
        t.U[ri] = safeUnion([...(t.U[ri] ? [t.U[ri] as PolyF] : []), ...t.pending[ri]]);
        t.pending[ri] = [];
      }
      const U = t.U[ri];
      t.fog[ri] = U ? safeDifference(t.box, U) : t.box;
      if (U) {
        try {
          const ml = multiLineString(ringsOf(U));
          t.lines[ri] = bboxClip(ml, t.bbox) as Feature<MultiLineString>;
        } catch {
          t.lines[ri] = null;
        }
      } else t.lines[ri] = null;
    });
    if (t.stalePending.length) {
      t.stale = safeUnion([...(t.stale ? [t.stale] : []), ...t.stalePending]);
      t.stalePending = [];
    }
    const staleClip = safeIntersect(t.stale, t.box);
    t.veil = staleClip ? safeDifference(staleClip, t.U[0]) : null;
    t.clipped = safeIntersect(t.U[0], t.box);
    const prev = t.area;
    t.area = t.clipped ? turfArea(t.clipped) : 0;
    t.dirty = false;
    return t.area - prev;
  }

  private recomputeOutside() {
    if (!this.outsideDirty) return;
    this.outsideDirty = false;
    const boxes = [...this.tiles.values()].map((t) => t.box as PolyF);
    const merged = safeUnion(boxes);
    this.outside = safeDifference(turfPolygon([WORLD]) as PolyF, merged);
  }

  flush(rebuilt = false): EngineChange {
    if (this.flushTimer !== null) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    let delta = 0;
    for (const t of this.dirty) delta += this.recomputeTile(t);
    this.dirty.clear();
    this.recomputeOutside();
    this.totalArea += delta;
    const change = { areaDelta: delta, totalArea: this.totalArea, rebuilt };
    this.emit(change);
    return change;
  }

  reset() {
    this.tiles.clear();
    this.dirty.clear();
    this.outside = turfPolygon([WORLD]) as PolyF;
    this.outsideDirty = false;
    this.totalArea = 0;
  }

  /**
   * Rebuilds all geometry from raw track points. `freshCutoff` (ms) marks points older than it
   * as regrown (hardcore mode); null = everything stays revealed forever.
   */
  rebuild(points: StoredPoint[], freshCutoff: number | null) {
    this.reset();
    const sorted = [...points].sort((a, b) => a.t - b.t);
    // split into connected runs, simplify each run (straight streets → few long capsules)
    let run: StoredPoint[] = [];
    let runFresh = true;
    const flushRun = () => {
      if (!run.length) return;
      const simple = run.length > 2 ? simplifyRun(run, 2.5) : run;
      if (simple.length === 1) this.addSegment(null, simple[0], runFresh);
      for (let i = 1; i < simple.length; i++) {
        const a = simple[i - 1];
        const b = simple[i];
        const d = haversine(a, b);
        const pieces = Math.max(1, Math.ceil(d / 150));
        for (let k = 0; k < pieces; k++) {
          const p0 = { lng: a.lng + ((b.lng - a.lng) * k) / pieces, lat: a.lat + ((b.lat - a.lat) * k) / pieces };
          const p1 = { lng: a.lng + ((b.lng - a.lng) * (k + 1)) / pieces, lat: a.lat + ((b.lat - a.lat) * (k + 1)) / pieces };
          this.addSegment(p0, p1, runFresh);
        }
      }
      run = [];
    };
    for (const p of sorted) {
      const fresh = freshCutoff === null || p.t >= freshCutoff;
      if (p.bonus) {
        this.addSegment(null, p, fresh, p.bonus);
        continue;
      }
      const prev = run[run.length - 1];
      if (prev && !(p.t - prev.t <= 180_000 && haversine(prev, p) <= 160 && fresh === runFresh)) flushRun();
      if (!run.length) runFresh = fresh;
      run.push(p);
    }
    flushRun();
    if (this.flushTimer !== null) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    // full recompute
    this.totalArea = 0;
    for (const t of this.tiles.values()) {
      t.area = 0;
      this.dirty.add(t);
    }
    return this.flush(true);
  }

  isExplored(p: LngLat): boolean {
    const [x, y] = lngLatToTile(p.lng, p.lat, TILE_Z);
    const t = this.tiles.get(`${x}/${y}`);
    if (!t || !t.U[0]) return false;
    return booleanPointInPolygon(turfPoint([p.lng, p.lat]), t.U[0]);
  }

  /** Explored area (m²) inside the given polygon. */
  exploredWithin(poly: PolyF, bbox: [number, number, number, number]): number {
    let sum = 0;
    for (const t of this.tiles.values()) {
      if (!t.clipped) continue;
      const b = t.bbox;
      if (b[2] < bbox[0] || b[0] > bbox[2] || b[3] < bbox[1] || b[1] > bbox[3]) continue;
      const inter = safeIntersect(t.clipped, poly);
      if (inter) sum += turfArea(inter);
    }
    return sum;
  }

  getFogData(): FeatureCollection {
    const features: Feature[] = [];
    if (this.outside) features.push({ ...this.outside, properties: { r: -1 } });
    for (const t of this.tiles.values()) {
      t.fog.forEach((f, ri) => {
        if (f) features.push({ type: 'Feature', geometry: f.geometry, properties: { r: ri } });
      });
    }
    return { type: 'FeatureCollection', features };
  }

  getEdgeData(): FeatureCollection {
    const features: Feature[] = [];
    let i = 0;
    for (const t of this.tiles.values()) {
      t.lines.forEach((l, ri) => {
        if (l && l.geometry.coordinates.length) {
          features.push({ type: 'Feature', geometry: l.geometry, properties: { r: ri, i: i++ % 4 } });
        }
      });
    }
    return { type: 'FeatureCollection', features };
  }

  getVeilData(): FeatureCollection {
    const features: Feature[] = [];
    for (const t of this.tiles.values()) {
      if (t.veil) features.push({ type: 'Feature', geometry: t.veil.geometry, properties: {} });
    }
    return { type: 'FeatureCollection', features };
  }

  /** Unclipped explored geometry for a point's tile (used by mystery drop sampling). */
  hasAnyExploration(): boolean {
    return this.totalArea > 0;
  }

  serialize(): SerializedTile[] {
    return [...this.tiles.values()]
      .filter((t) => t.U[0] || t.stale)
      .map((t) => ({ key: t.key, U: t.U.map((u) => (u ? u.geometry : null)), stale: t.stale ? t.stale.geometry : null }));
  }

  load(data: SerializedTile[]) {
    this.reset();
    for (const s of data) {
      const [x, y] = s.key.split('/').map(Number);
      const t = this.tile(x, y);
      t.U = s.U.map((g) => (g ? ({ type: 'Feature', geometry: g, properties: {} } as PolyF) : null));
      t.stale = s.stale ? ({ type: 'Feature', geometry: s.stale, properties: {} } as PolyF) : null;
      this.dirty.add(t);
    }
    return this.flush(true);
  }
}

export const geoEngine = new GeoEngine();
