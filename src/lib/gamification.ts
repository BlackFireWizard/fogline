import type { ActivityMeta, Progress, QuestState, Tier } from '../types';
import { startOfWeek, weekKey } from './time';

export const TIER_NAMES = ['Gesperrt', 'Bronze', 'Silber', 'Gold', 'Onyx'] as const;

export const TIER_STYLE: Record<Tier, { from: string; to: string; ring: string; text: string }> = {
  0: { from: '#2A2D36', to: '#16181F', ring: 'rgba(255,255,255,0.12)', text: '#6B7280' },
  1: { from: '#F0B27A', to: '#8C4A1C', ring: '#E59866', text: '#F5CBA7' },
  2: { from: '#F4F6F7', to: '#7F8C8D', ring: '#D5DBDB', text: '#EAEDED' },
  3: { from: '#FFF3B0', to: '#B7860B', ring: '#F7C948', text: '#FFE58A' },
  4: { from: '#5B5F6B', to: '#050608', ring: '#C8FF00', text: '#C8FF00' }
};

export interface AggregateStats {
  totalKm: number;
  activities: number;
  fiveKs: number;
  hours: number;
  bestWeekKm: number;
  landmarks: number;
  totalAreaM2: number;
  thisWeekKm: number;
}

export function aggregate(acts: ActivityMeta[], progress: Progress, now = Date.now()): AggregateStats {
  const weeks = new Map<string, number>();
  let totalM = 0, fiveKs = 0, secs = 0, area = 0;
  for (const a of acts) {
    totalM += a.distanceM;
    secs += a.durationS;
    area += a.newAreaM2;
    if (a.distanceM >= 5000) fiveKs++;
    const wk = weekKey(a.startedAt);
    weeks.set(wk, (weeks.get(wk) ?? 0) + a.distanceM);
  }
  const ws = startOfWeek(now);
  const thisWeekM = acts.filter((a) => a.startedAt >= ws).reduce((s, a) => s + a.distanceM, 0);
  return {
    totalKm: totalM / 1000,
    activities: acts.length,
    fiveKs,
    hours: secs / 3600,
    bestWeekKm: Math.max(0, ...weeks.values()) / 1000,
    landmarks: Object.keys(progress.discovered).length,
    totalAreaM2: area,
    thisWeekKm: thisWeekM / 1000
  };
}

export interface BadgeDef {
  key: string;
  title: string;
  desc: string;
  unit: string;
  thresholds: [number, number, number, number];
  value: (s: AggregateStats) => number;
  icon: 'gauge' | 'five' | 'sun' | 'calendar' | 'landmark';
}

export const BADGES: BadgeDef[] = [
  { key: 'odometer', title: 'Odometer', desc: 'Gesamtdistanz aller Aktivitäten', unit: 'km', thresholds: [10, 50, 250, 1000], value: (s) => s.totalKm, icon: 'gauge' },
  { key: 'club5k', title: '5K-Club', desc: 'Aktivitäten mit mindestens 5 km', unit: 'x', thresholds: [1, 5, 20, 50], value: (s) => s.fiveKs, icon: 'five' },
  { key: 'outside', title: 'Zeit draußen', desc: 'Stunden in Bewegung', unit: 'h', thresholds: [5, 25, 100, 300], value: (s) => s.hours, icon: 'sun' },
  { key: 'bigweek', title: 'Große Woche', desc: 'Beste Woche in Kilometern', unit: 'km', thresholds: [10, 25, 50, 100], value: (s) => s.bestWeekKm, icon: 'calendar' },
  { key: 'collector', title: 'Wahrzeichen-Sammler', desc: 'Entdeckte Wahrzeichen', unit: '', thresholds: [5, 15, 40, 100], value: (s) => s.landmarks, icon: 'landmark' }
];

export function tierFor(def: BadgeDef, s: AggregateStats): Tier {
  const v = def.value(s);
  let t: Tier = 0;
  def.thresholds.forEach((th, i) => {
    if (v >= th) t = (i + 1) as Tier;
  });
  return t;
}

export function nextThreshold(def: BadgeDef, s: AggregateStats): { value: number; next: number | null; pct: number } {
  const v = def.value(s);
  const t = tierFor(def, s);
  if (t >= 4) return { value: v, next: null, pct: 1 };
  const ti: number = t;
  const th: number[] = def.thresholds;
  const prev = ti === 0 ? 0 : th[ti - 1];
  const next = th[ti];
  return { value: v, next, pct: Math.max(0, Math.min(1, (v - prev) / (next - prev))) };
}

export interface QuestDef {
  id: string;
  title: string;
  target: number;
  xp: number;
  value: (q: QuestState) => number;
  format: (v: number) => string;
}

export const QUESTS: QuestDef[] = [
  { id: 'newterrain', title: 'Lüfte 1,5 km unbekannte Straßen', target: 1500, xp: 300, value: (q) => q.newTerrainM, format: (v) => `${(v / 1000).toFixed(2).replace('.', ',')} / 1,5 km` },
  { id: 'landmarks', title: 'Entdecke 2 neue Wahrzeichen', target: 2, xp: 250, value: (q) => q.landmarks, format: (v) => `${Math.min(v, 2)} / 2` },
  { id: 'combo', title: 'Erreiche einen 2x Neuland-Multiplikator', target: 2, xp: 200, value: (q) => q.maxMultiplier, format: (v) => `${v.toFixed(1).replace('.', ',')}x / 2,0x` },
  { id: 'activities', title: 'Schließe 3 Aktivitäten ab', target: 3, xp: 150, value: (q) => q.activities, format: (v) => `${Math.min(v, 3)} / 3` },
  { id: 'mystery', title: 'Finde einen Mystery Drop', target: 1, xp: 200, value: (q) => q.mysteries, format: (v) => `${Math.min(v, 1)} / 1` },
  { id: 'distance', title: 'Lege diese Woche 10 km zurück', target: 10000, xp: 250, value: (q) => q.distanceM, format: (v) => `${(v / 1000).toFixed(1).replace('.', ',')} / 10 km` }
];

export function freshQuestState(now = Date.now()): QuestState {
  return { weekKey: weekKey(now), newTerrainM: 0, landmarks: 0, maxMultiplier: 1, activities: 0, mysteries: 0, distanceM: 0, completed: [] };
}

export function levelFromXp(xp: number): { level: number; current: number; needed: number; pct: number } {
  // level n starts at 150 * (n-1)^1.6 XP
  const base = (n: number) => Math.round(150 * Math.pow(n - 1, 1.6));
  let level = 1;
  while (base(level + 1) <= xp) level++;
  const start = base(level);
  const end = base(level + 1);
  return { level, current: xp - start, needed: end - start, pct: (xp - start) / (end - start) };
}

export function multiplierFor(neulandM: number): number {
  if (neulandM >= 600) return 3;
  if (neulandM >= 250) return 2;
  if (neulandM >= 80) return 1.5;
  return 1;
}
