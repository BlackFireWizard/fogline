import type { Feature, FeatureCollection, Polygon } from 'geojson';
import { haversine, lerpLngLat, offsetMeters } from '../lib/geo';
import type { Activity } from '../types';

/** Dense points along every recorded/imported track (feeds the heat & thermal layers). */
export function heatPoints(acts: Activity[]): FeatureCollection {
  const features: Feature[] = [];
  for (const a of acts) {
    const pts = a.points;
    for (let i = 1; i < pts.length; i++) {
      const p0 = { lng: pts[i - 1][0], lat: pts[i - 1][1] };
      const p1 = { lng: pts[i][0], lat: pts[i][1] };
      const d = haversine(p0, p1);
      if (d > 400) continue;
      const n = Math.max(1, Math.round(d / 12));
      for (let k = 0; k < n; k++) {
        const p = lerpLngLat(p0, p1, k / n);
        features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: {} });
      }
    }
  }
  return { type: 'FeatureCollection', features };
}

export function trackLines(acts: Activity[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: acts
      .filter((a) => a.points.length > 1)
      .map((a) => ({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: a.points.map((p) => [p[0], p[1]]) },
        properties: { id: a.id }
      }))
  };
}

/**
 * "Skyline": hexagon bins along the tracks. Each distinct activity that passes through a hex adds
 * one storey, so frequently used streets grow into a glowing 3D skyline.
 */
export function skylineHexes(acts: Activity[], hexRadiusM = 16): FeatureCollection {
  const origin = acts.find((a) => a.points.length)?.points[0];
  if (!origin) return { type: 'FeatureCollection', features: [] };
  const o = { lng: origin[0], lat: origin[1] };
  const mLat = 111_320;
  const mLng = 111_320 * Math.cos((o.lat * Math.PI) / 180);
  const s = hexRadiusM;
  const bins = new Map<string, { q: number; r: number; acts: Set<string> }>();
  const roundHex = (qf: number, rf: number) => {
    let x = qf, z = rf, y = -x - z;
    let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
    const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
    if (dx > dy && dx > dz) rx = -ry - rz;
    else if (dy > dz) ry = -rx - rz;
    else rz = -rx - ry;
    return [rx, rz] as const;
  };
  for (const a of acts) {
    const pts = a.points;
    for (let i = 0; i < pts.length; i++) {
      const steps: [number, number][] = [[pts[i][0], pts[i][1]]];
      if (i > 0) {
        const p0 = { lng: pts[i - 1][0], lat: pts[i - 1][1] };
        const p1 = { lng: pts[i][0], lat: pts[i][1] };
        const d = haversine(p0, p1);
        if (d < 400) {
          const n = Math.ceil(d / (s * 0.8));
          for (let k = 1; k < n; k++) {
            const p = lerpLngLat(p0, p1, k / n);
            steps.push([p.lng, p.lat]);
          }
        }
      }
      for (const [lng, lat] of steps) {
        const x = (lng - o.lng) * mLng;
        const y = (lat - o.lat) * mLat;
        const qf = ((2 / 3) * x) / s;
        const rf = ((-1 / 3) * x + (Math.sqrt(3) / 3) * y) / s;
        const [q, r] = roundHex(qf, rf);
        const key = `${q},${r}`;
        let b = bins.get(key);
        if (!b) {
          b = { q, r, acts: new Set() };
          bins.set(key, b);
        }
        b.acts.add(a.id);
      }
    }
  }
  const features: Feature<Polygon>[] = [];
  for (const b of bins.values()) {
    const cx = s * 1.5 * b.q;
    const cy = s * Math.sqrt(3) * (b.r + b.q / 2);
    const ring: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i;
      const p = offsetMeters(o, cx + Math.cos(ang) * s * 0.92, cy + Math.sin(ang) * s * 0.92);
      ring.push([p.lng, p.lat]);
    }
    ring.push(ring[0]);
    const visits = b.acts.size;
    features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: { visits, height: 6 + visits * 9 } });
  }
  return { type: 'FeatureCollection', features };
}
