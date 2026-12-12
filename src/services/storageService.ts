import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  Activity,
  ActivityMeta,
  Profile,
  Progress,
  QuestState,
  Settings,
  StoredPoint,
  StreakState,
  MysteryTarget
} from '../types';
import type { SerializedTile } from './geoEngine';

/* ---------------------------------- IndexedDB (große Geo-Daten) ---------------------------------- */

interface FoglineDB extends DBSchema {
  points: { key: number; value: StoredPoint; indexes: { t: number } };
  activities: { key: string; value: Activity; indexes: { startedAt: number } };
  snapshot: { key: string; value: { key: string; mode: string; tiles: SerializedTile[]; savedAt: number } };
  cache: { key: string; value: { key: string; savedAt: number; data: unknown } };
}

let dbPromise: Promise<IDBPDatabase<FoglineDB>> | null = null;

function db() {
  if (!dbPromise) {
    dbPromise = openDB<FoglineDB>('fogline', 1, {
      upgrade(d) {
        const pts = d.createObjectStore('points', { keyPath: 'id', autoIncrement: true });
        pts.createIndex('t', 't');
        const acts = d.createObjectStore('activities', { keyPath: 'id' });
        acts.createIndex('startedAt', 'startedAt');
        d.createObjectStore('snapshot', { keyPath: 'key' });
        d.createObjectStore('cache', { keyPath: 'key' });
      }
    });
  }
  return dbPromise;
}

export async function addPoints(points: StoredPoint[]) {
  if (!points.length) return;
  const tx = (await db()).transaction('points', 'readwrite');
  await Promise.all([...points.map((p) => tx.store.add(p)), tx.done]);
}

export async function getAllPoints(): Promise<StoredPoint[]> {
  return (await db()).getAllFromIndex('points', 't');
}

export async function countPoints(): Promise<number> {
  return (await db()).count('points');
}

export async function saveActivity(a: Activity) {
  await (await db()).put('activities', a);
}

export async function getActivity(id: string): Promise<Activity | undefined> {
  return (await db()).get('activities', id);
}

export async function deleteActivity(id: string) {
  await (await db()).delete('activities', id);
}

export async function getAllActivities(): Promise<Activity[]> {
  const all = await (await db()).getAllFromIndex('activities', 'startedAt');
  return all.reverse();
}

export function toMeta(a: Activity): ActivityMeta {
  const { points, ...rest } = a;
  const step = Math.max(1, Math.floor(points.length / 80));
  const preview: [number, number][] = [];
  for (let i = 0; i < points.length; i += step) preview.push([points[i][0], points[i][1]]);
  if (points.length) preview.push([points[points.length - 1][0], points[points.length - 1][1]]);
  return { ...rest, preview };
}

export async function saveSnapshot(mode: string, tiles: SerializedTile[]) {
  await (await db()).put('snapshot', { key: 'fog', mode, tiles, savedAt: Date.now() });
}

export async function loadSnapshot(): Promise<{ mode: string; tiles: SerializedTile[] } | undefined> {
  return (await db()).get('snapshot', 'fog');
}

export async function cacheGet<T>(key: string, maxAgeMs: number): Promise<T | null> {
  const rec = await (await db()).get('cache', key);
  if (!rec || Date.now() - rec.savedAt > maxAgeMs) return null;
  return rec.data as T;
}

export async function cacheSet(key: string, data: unknown) {
  await (await db()).put('cache', { key, savedAt: Date.now(), data });
}

export async function clearGeoData() {
  const d = await db();
  await Promise.all([d.clear('points'), d.clear('activities'), d.clear('snapshot')]);
}

/* ------------------------------ localStorage (Profil & Einstellungen) ----------------------------- */

const LS = {
  profile: 'fogline.profile',
  settings: 'fogline.settings',
  streak: 'fogline.streak',
  quests: 'fogline.quests',
  progress: 'fogline.progress',
  mystery: 'fogline.mystery',
  onboarded: 'fogline.onboarded',
  lastPos: 'fogline.lastPos'
} as const;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) } as T;
  } catch {
    return fallback;
  }
}

function readRaw<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota exceeded or private mode – ignore */
  }
}

export const defaultSettings: Settings = {
  units: 'metric',
  mapStyle: 'standard',
  fogStyle: 'dynamic',
  labelsAboveFog: true,
  showPlaceNames: true,
  showLandmarks: true,
  showFriends: true,
  heatMode: 'none',
  hardcore: false,
  timeShiftDays: 0,
  frameMode: 'phone'
};

export const defaultProgress: Progress = {
  xp: 0,
  discovered: {},
  badgeTiers: {},
  crests: {},
  mysteriesFound: 0,
  maxMultiplierEver: 1
};

export const local = {
  getProfile: () => readRaw<Profile>(LS.profile),
  setProfile: (p: Profile | null) => write(LS.profile, p),
  getSettings: () => read<Settings>(LS.settings, defaultSettings),
  setSettings: (s: Settings) => write(LS.settings, s),
  getStreak: () => read<StreakState>(LS.streak, { days: [] }),
  setStreak: (s: StreakState) => write(LS.streak, s),
  getQuests: () => readRaw<QuestState>(LS.quests),
  setQuests: (q: QuestState) => write(LS.quests, q),
  getProgress: () => read<Progress>(LS.progress, defaultProgress),
  setProgress: (p: Progress) => write(LS.progress, p),
  getMystery: () => readRaw<MysteryTarget>(LS.mystery),
  setMystery: (m: MysteryTarget | null) => write(LS.mystery, m),
  isOnboarded: () => localStorage.getItem(LS.onboarded) === '1',
  setOnboarded: (v: boolean) => (v ? localStorage.setItem(LS.onboarded, '1') : localStorage.removeItem(LS.onboarded)),
  getLastPos: () => readRaw<{ lng: number; lat: number }>(LS.lastPos),
  setLastPos: (p: { lng: number; lat: number }) => write(LS.lastPos, p),
  clearAll: () => Object.values(LS).forEach((k) => localStorage.removeItem(k))
};
