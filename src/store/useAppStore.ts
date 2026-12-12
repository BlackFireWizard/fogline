import { create } from 'zustand';
import { freshQuestState } from '../lib/gamification';
import { weekKey } from '../lib/time';
import { local } from '../services/storageService';
import type {
  ActivityMeta,
  Celebration,
  District,
  DistrictProgress,
  Landmark,
  LngLat,
  MysteryTarget,
  Profile,
  Progress,
  QuestState,
  ResolvedFogStyle,
  SessionStats,
  Settings,
  SheetId,
  StreakState,
  TabId,
  Toast
} from '../types';

export type PositionSource = 'sim' | 'gps';
export type SimSpeed = 5 | 12 | 40;

export interface SimulatorState {
  open: boolean;
  source: PositionSource;
  speedKmh: SimSpeed;
  clickToWalk: boolean;
  followRoads: boolean;
  gpsError: string | null;
  walkTarget: LngLat | null;
}

export const emptySession = (): SessionStats => ({
  active: false,
  startedAt: 0,
  distanceM: 0,
  newAreaM2: 0,
  newTerrainM: 0,
  multiplier: 1,
  maxMultiplier: 1,
  xp: 0,
  landmarks: [],
  points: []
});

function loadQuests(): QuestState {
  const q = local.getQuests();
  if (!q || q.weekKey !== weekKey(Date.now())) return freshQuestState();
  return q;
}

interface AppState {
  onboarded: boolean;
  profile: Profile | null;
  settings: Settings;
  tab: TabId;
  sheet: SheetId;
  position: LngLat | null;
  heading: number;
  mapBearing: number;
  follow: boolean;
  session: SessionStats;
  landmarks: Landmark[];
  landmarkSource: string;
  districts: District[];
  districtSource: string;
  districtProgress: Record<string, DistrictProgress>;
  totalExploredM2: number;
  activities: ActivityMeta[];
  progress: Progress;
  streak: StreakState;
  quests: QuestState;
  mystery: MysteryTarget | null;
  celebrations: Celebration[];
  toasts: Toast[];
  simulator: SimulatorState;
  resolvedFog: ResolvedFogStyle;
  weatherLabel: string | null;
  engineBusy: string | null;
  replay: { active: boolean; progress: number; name: string } | null;

  setOnboarded: (v: boolean) => void;
  setProfile: (p: Profile | null) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setTab: (t: TabId) => void;
  setSheet: (s: SheetId) => void;
  setPosition: (p: LngLat, heading?: number) => void;
  setMapBearing: (b: number) => void;
  setFollow: (f: boolean) => void;
  setSession: (s: SessionStats) => void;
  patchSession: (p: Partial<SessionStats>) => void;
  setLandmarks: (l: Landmark[], source: string) => void;
  setDistricts: (d: District[], source: string) => void;
  setDistrictProgress: (p: Record<string, DistrictProgress>, total: number) => void;
  setActivities: (a: ActivityMeta[]) => void;
  setProgress: (p: Progress) => void;
  setStreak: (s: StreakState) => void;
  setQuests: (q: QuestState) => void;
  setMystery: (m: MysteryTarget | null) => void;
  celebrate: (c: Celebration) => void;
  dismissCelebration: () => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  dismissToast: (id: number) => void;
  patchSimulator: (p: Partial<SimulatorState>) => void;
  setResolvedFog: (f: ResolvedFogStyle, weather: string | null) => void;
  setEngineBusy: (msg: string | null) => void;
  setReplay: (r: AppState['replay']) => void;
}

let toastId = 1;

export const useAppStore = create<AppState>((set, get) => ({
  onboarded: local.isOnboarded() && local.getProfile() !== null,
  profile: local.getProfile(),
  settings: local.getSettings(),
  tab: 'map',
  sheet: null,
  position: local.getLastPos(),
  heading: 0,
  mapBearing: -15,
  follow: true,
  session: emptySession(),
  landmarks: [],
  landmarkSource: '',
  districts: [],
  districtSource: '',
  districtProgress: {},
  totalExploredM2: 0,
  activities: [],
  progress: local.getProgress(),
  streak: local.getStreak(),
  quests: loadQuests(),
  mystery: local.getMystery(),
  celebrations: [],
  toasts: [],
  simulator: { open: false, source: 'sim', speedKmh: 5, clickToWalk: true, followRoads: true, gpsError: null, walkTarget: null },
  resolvedFog: 'plain',
  weatherLabel: null,
  engineBusy: null,
  replay: null,

  setOnboarded: (v) => {
    local.setOnboarded(v);
    set({ onboarded: v });
  },
  setProfile: (p) => {
    local.setProfile(p);
    set({ profile: p });
  },
  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    local.setSettings(settings);
    set({ settings });
  },
  setTab: (tab) => set({ tab, sheet: null }),
  setSheet: (sheet) => set({ sheet }),
  setPosition: (position, heading) => set(heading === undefined ? { position } : { position, heading }),
  setMapBearing: (mapBearing) => set({ mapBearing }),
  setFollow: (follow) => set({ follow }),
  setSession: (session) => set({ session }),
  patchSession: (p) => set({ session: { ...get().session, ...p } }),
  setLandmarks: (landmarks, landmarkSource) => set({ landmarks, landmarkSource }),
  setDistricts: (districts, districtSource) => set({ districts, districtSource }),
  setDistrictProgress: (districtProgress, totalExploredM2) => set({ districtProgress, totalExploredM2 }),
  setActivities: (activities) => set({ activities }),
  setProgress: (progress) => {
    local.setProgress(progress);
    set({ progress });
  },
  setStreak: (streak) => {
    local.setStreak(streak);
    set({ streak });
  },
  setQuests: (quests) => {
    local.setQuests(quests);
    set({ quests });
  },
  setMystery: (mystery) => {
    local.setMystery(mystery);
    set({ mystery });
  },
  celebrate: (c) => set({ celebrations: [...get().celebrations, c] }),
  dismissCelebration: () => set({ celebrations: get().celebrations.slice(1) }),
  toast: (text, tone = 'plain') => {
    const id = toastId++;
    set({ toasts: [...get().toasts, { id, text, tone }] });
    window.setTimeout(() => get().dismissToast(id), 3200);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  patchSimulator: (p) => set({ simulator: { ...get().simulator, ...p } }),
  setResolvedFog: (resolvedFog, weatherLabel) => set({ resolvedFog, weatherLabel }),
  setEngineBusy: (engineBusy) => set({ engineBusy }),
  setReplay: (replay) => set({ replay })
}));
