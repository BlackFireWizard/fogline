import type { LngLat } from '../types';

/** Pedestrian routing via the free OSM routing service; falls back to a straight line. */
export async function routeOnFoot(from: LngLat, to: LngLat): Promise<LngLat[]> {
  const url = `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error('routing failed');
    const json = (await res.json()) as { routes?: { geometry: { coordinates: [number, number][] } }[] };
    const coords = json.routes?.[0]?.geometry.coordinates;
    if (!coords || coords.length < 2) throw new Error('no route');
    return [from, ...coords.map(([lng, lat]) => ({ lng, lat })), to];
  } catch {
    return [from, to];
  } finally {
    clearTimeout(timer);
  }
}
