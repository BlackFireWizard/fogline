export type Units = 'metric' | 'imperial';
export type AvatarKind = 'mia' | 'leo';
export type MapStyleId = 'standard' | 'satellite' | 'day' | 'palm' | 'toy';
export type FogStyleId = 'none' | 'plain' | 'classic' | 'clouds' | 'snow' | 'leaves' | 'dynamic';
export type ResolvedFogStyle = Exclude<FogStyleId, 'dynamic'>;
export type HeatMode = 'none' | 'heat' | 'skyline' | 'thermal';
export type TabId = 'map' | 'activities' | 'territory' | 'friends' | 'profile';
export type SheetId = null | 'layers' | 'mapStyle' | 'fog' | 'heat' | 'streak' | 'mystery';
export type Tier = 0 | 1 | 2 | 3 | 4; // 0 = locked, 1 bronze, 2 silver, 3 gold, 4 onyx
export type ActivityType = 'walk' | 'run' | 'import';

export interface LngLat {
  lng: number;
  lat: number;
}

export interface Profile {
  name: string;
  username: string;
  units: Units;
  motivations: string[];
  sources: string[];
  avatar: AvatarKind;
  createdAt: number;
}

export interface Settings {
  units: Units;
  mapStyle: MapStyleId;
  fogStyle: FogStyleId;
  labelsAboveFog: boolean;
  showPlaceNames: boolean;
  showLandmarks: boolean;
  showFriends: boolean;
  heatMode: HeatMode;
  hardcore: boolean;
  timeShiftDays: number;
  frameMode: 'phone' | 'full';
}

/** [lng, lat, unix ms] */
export type TrackPoint = [number, number, number];

export interface StoredPoint {
  id?: number;
  lng: number;
  lat: number;
  t: number;
  /** reveal radius bonus (landmark discoveries) */
  bonus?: number;
}

export interface Activity {
  id: string;
  type: ActivityType;
  name: string;
  startedAt: number;
  endedAt: number;
  durationS: number;
  distanceM: number;
  newAreaM2: number;
  newTerrainM: number;
  xp: number;
  maxMultiplier: number;
  landmarks: string[];
  points: TrackPoint[];
  source: 'live' | 'simulator' | 'gpx' | 'demo';
}

export type ActivityMeta = Omit<Activity, 'points'> & { preview: [number, number][] };

export interface Landmark {
  id: string;
  name: string;
  kind: string;
  lng: number;
  lat: number;
}

export interface DiscoveredLandmark {
  id: string;
  name: string;
  kind: string;
  at: number;
}

export interface District {
  id: string;
  name: string;
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon;
  areaM2: number;
  bbox: [number, number, number, number];
  generated: boolean;
}

export interface DistrictProgress {
  exploredM2: number;
  pct: number;
}

export interface MysteryTarget {
  lng: number;
  lat: number;
  radiusKm: number;
  createdAt: number;
}

export interface SessionStats {
  active: boolean;
  startedAt: number;
  distanceM: number;
  newAreaM2: number;
  newTerrainM: number;
  multiplier: number;
  maxMultiplier: number;
  xp: number;
  landmarks: string[];
  points: TrackPoint[];
}

export interface QuestState {
  weekKey: string;
  newTerrainM: number;
  landmarks: number;
  maxMultiplier: number;
  activities: number;
  mysteries: number;
  distanceM: number;
  completed: string[];
}

export interface Progress {
  xp: number;
  discovered: Record<string, DiscoveredLandmark>;
  badgeTiers: Record<string, Tier>;
  crests: Record<string, number>;
  mysteriesFound: number;
  maxMultiplierEver: number;
}

export interface StreakState {
  days: string[];
}

export type Celebration =
  | { kind: 'landmark'; landmark: Landmark; xp: number }
  | { kind: 'badge'; badgeKey: string; tier: Tier }
  | { kind: 'crest'; district: string; level: number }
  | { kind: 'quest'; title: string; xp: number }
  | { kind: 'mystery'; xp: number }
  | { kind: 'summary'; activity: ActivityMeta };

export interface Toast {
  id: number;
  text: string;
  tone?: 'neon' | 'orange' | 'plain';
}
