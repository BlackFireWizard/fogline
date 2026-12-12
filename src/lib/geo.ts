import type { LngLat } from '../types';

const R_EARTH = 6371008.8;
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

export function haversine(a: LngLat, b: LngLat): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Initial bearing in degrees (0 = north, clockwise). */
export function bearingTo(a: LngLat, b: LngLat): number {
  const p1 = toRad(a.lat);
  const p2 = toRad(b.lat);
  const dl = toRad(b.lng - a.lng);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Move a point by meters east (dx) and north (dy) using a local tangent plane. */
export function offsetMeters(p: LngLat, dx: number, dy: number): LngLat {
  const lat = p.lat + toDeg(dy / R_EARTH);
  const lng = p.lng + toDeg(dx / (R_EARTH * Math.cos(toRad(p.lat))));
  return { lng, lat };
}

export function destination(p: LngLat, distanceM: number, bearingDeg: number): LngLat {
  const b = toRad(bearingDeg);
  return offsetMeters(p, Math.sin(b) * distanceM, Math.cos(b) * distanceM);
}

export function lerpLngLat(a: LngLat, b: LngLat, t: number): LngLat {
  return { lng: a.lng + (b.lng - a.lng) * t, lat: a.lat + (b.lat - a.lat) * t };
}

/**
 * Builds a closed polygon ring ("capsule") around segment a→b with radius r meters.
 * With b === null a circle is produced. Rings are counter-clockwise (RFC 7946).
 */
export function capsuleRing(a: LngLat, b: LngLat | null, r: number, segs = 7): [number, number][] {
  const lat0 = a.lat;
  const mPerDegLat = (Math.PI * R_EARTH) / 180;
  const mPerDegLng = mPerDegLat * Math.cos(toRad(lat0));
  const toLL = (x: number, y: number): [number, number] => [a.lng + x / mPerDegLng, a.lat + y / mPerDegLat];
  const ring: [number, number][] = [];
  if (!b) {
    const n = segs * 2 + 4;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      ring.push(toLL(Math.cos(ang) * r, Math.sin(ang) * r));
    }
    ring.push(ring[0]);
    return ring;
  }
  const bx = (b.lng - a.lng) * mPerDegLng;
  const by = (b.lat - a.lat) * mPerDegLat;
  const len = Math.hypot(bx, by);
  if (len < 0.5) return capsuleRing(a, null, r, segs);
  const dir = Math.atan2(by, bx);
  // semicircle around b (from dir-90° to dir+90°), then around a (dir+90° to dir+270°)
  for (let i = 0; i <= segs; i++) {
    const ang = dir - Math.PI / 2 + (i / segs) * Math.PI;
    ring.push(toLL(bx + Math.cos(ang) * r, by + Math.sin(ang) * r));
  }
  for (let i = 0; i <= segs; i++) {
    const ang = dir + Math.PI / 2 + (i / segs) * Math.PI;
    ring.push(toLL(Math.cos(ang) * r, Math.sin(ang) * r));
  }
  ring.push(ring[0]);
  return ring;
}

export function ringBBox(ring: [number, number][]): [number, number, number, number] {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

/** Web-Mercator tile helpers (used to partition the fog engine spatially). */
export function lngLatToTile(lng: number, lat: number, z: number): [number, number] {
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latR = toRad(lat);
  const y = Math.floor(((1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2) * n);
  return [x, y];
}

export function tileToBBox(x: number, y: number, z: number): [number, number, number, number] {
  const n = 2 ** z;
  const lng0 = (x / n) * 360 - 180;
  const lng1 = ((x + 1) / n) * 360 - 180;
  const lat0 = toDeg(Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n))));
  const lat1 = toDeg(Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))));
  return [lng0, lat0, lng1, lat1];
}

/** Seeded pseudo random generator (mulberry32). */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Douglas–Peucker-free light decimation: keep points at least minM apart. */
export function decimate<T extends LngLat>(pts: T[], minM: number): T[] {
  if (pts.length < 3) return pts.slice();
  const out: T[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    if (haversine(out[out.length - 1], pts[i]) >= minM) out.push(pts[i]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
