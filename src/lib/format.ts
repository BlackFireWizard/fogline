import type { Units } from '../types';

const nf = (digits: number) =>
  new Intl.NumberFormat('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function formatDistance(m: number, units: Units, digits = 2): { value: string; unit: string } {
  if (units === 'imperial') {
    const mi = m / 1609.344;
    if (mi < 0.1) return { value: nf(0).format(m * 3.28084), unit: 'ft' };
    return { value: nf(digits).format(mi), unit: 'mi' };
  }
  if (m < 1000 && digits > 0 && m < 100) return { value: nf(0).format(m), unit: 'm' };
  return { value: nf(digits).format(m / 1000), unit: 'km' };
}

export function formatDistanceStr(m: number, units: Units, digits = 2): string {
  const d = formatDistance(m, units, digits);
  return `${d.value} ${d.unit}`;
}

export function formatDuration(s: number): string {
  const sec = Math.max(0, Math.floor(s));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(ss)}` : `${pad(m)}:${pad(ss)}`;
}

export function formatPace(distanceM: number, durationS: number, units: Units): string {
  const unitM = units === 'imperial' ? 1609.344 : 1000;
  if (distanceM < 20 || durationS < 5) return `–'––"`;
  const secPer = durationS / (distanceM / unitM);
  if (!isFinite(secPer) || secPer > 99 * 60) return `–'––"`;
  const m = Math.floor(secPer / 60);
  const s = Math.round(secPer % 60);
  return `${m}'${s.toString().padStart(2, '0')}"`;
}

export function paceUnit(units: Units): string {
  return units === 'imperial' ? '/mi' : '/km';
}

export function formatArea(m2: number, units: Units): string {
  if (units === 'imperial') {
    const ft2 = m2 * 10.7639;
    if (ft2 > 2_000_000) return `${nf(2).format(m2 / 2_589_988)} mi²`;
    return `${nf(0).format(ft2)} ft²`;
  }
  if (m2 >= 1_000_000) return `${nf(2).format(m2 / 1_000_000)} km²`;
  return `${nf(0).format(m2)} m²`;
}

export function formatNumber(n: number, digits = 0): string {
  return nf(digits).format(n);
}

export function formatDate(ts: number): string {
  return new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: 'short' }).format(ts);
}

export function formatTime(ts: number): string {
  return new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' }).format(ts);
}
