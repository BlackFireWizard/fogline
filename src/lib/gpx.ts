import { haversine } from './geo';
import type { TrackPoint } from '../types';

export interface ParsedGpx {
  name: string;
  points: TrackPoint[];
  hadTimes: boolean;
}

export function parseGpx(xml: string, fallbackName: string): ParsedGpx {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Ungültige GPX-Datei');
  const nodes = [...Array.from(doc.getElementsByTagName('trkpt')), ...Array.from(doc.getElementsByTagName('rtept'))];
  if (nodes.length < 2) throw new Error('Keine Trackpunkte in der GPX-Datei gefunden');
  const nameEl = doc.querySelector('trk > name') ?? doc.querySelector('metadata > name');
  const raw = nodes
    .map((n) => {
      const lat = parseFloat(n.getAttribute('lat') ?? '');
      const lng = parseFloat(n.getAttribute('lon') ?? '');
      const timeText = n.getElementsByTagName('time')[0]?.textContent ?? null;
      const t = timeText ? Date.parse(timeText) : NaN;
      return { lat, lng, t };
    })
    .filter((p) => isFinite(p.lat) && isFinite(p.lng));
  const hadTimes = raw.every((p) => isFinite(p.t));
  const points: TrackPoint[] = [];
  // synthesise timestamps at 5 km/h if the file has none
  let clock = Date.now() - 3600_000;
  raw.forEach((p, i) => {
    if (!hadTimes && i > 0) clock += (haversine(raw[i - 1], p) / (5 / 3.6)) * 1000;
    points.push([p.lng, p.lat, hadTimes ? p.t : clock]);
  });
  return { name: nameEl?.textContent?.trim() || fallbackName, points, hadTimes };
}

export function trackDistance(points: TrackPoint[]): number {
  let d = 0;
  for (let i = 1; i < points.length; i++) {
    const seg = haversine({ lng: points[i - 1][0], lat: points[i - 1][1] }, { lng: points[i][0], lat: points[i][1] });
    if (seg < 500) d += seg;
  }
  return d;
}
