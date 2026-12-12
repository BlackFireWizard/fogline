import type { Feature, MultiPolygon, Polygon } from 'geojson';
import { BADGES, aggregate, freshQuestState, multiplierFor, QUESTS, tierFor } from '../lib/gamification';
import { bearingTo, destination, haversine, seededRandom } from '../lib/geo';
import { parseGpx, trackDistance } from '../lib/gpx';
import { DAY_MS, dayKey, uid, weekKey } from '../lib/time';
import { emptySession, useAppStore } from '../store/useAppStore';
import type { Activity, DistrictProgress, Landmark, LngLat, StoredPoint, Tier, TrackPoint } from '../types';
import { geoEngine, type EngineChange } from './geoEngine';
import { BERLIN_CENTER, loadDistricts, loadLandmarks } from './overpassService';
import { positionBus, replayBus } from './positionBus';
import {
  addPoints,
  clearGeoData,
  defaultProgress,
  getAllActivities,
  getAllPoints,
  loadSnapshot,
  local,
  saveActivity,
  saveSnapshot,
  toMeta
} from './storageService';
import { fetchWeather, resolveDynamicFog } from './weatherService';

const REGROW_DAYS = 180;
const STEP_M = 6;
const DISCOVER_M = 50;
const MYSTERY_ARRIVE_M = 40;
const LANDMARK_XP = 150;
const MYSTERY_XP = 250;

const S = () => useAppStore.getState();

function freshCutoff(): number | null {
  const { hardcore, timeShiftDays } = S().settings;
  if (!hardcore) return null;
  return Date.now() + timeShiftDays * DAY_MS - REGROW_DAYS * DAY_MS;
}

function engineMode(): string {
  const c = freshCutoff();
  return c === null ? 'normal' : `hc:${Math.floor(c / DAY_MS)}`;
}

function activityName(ts: number, type: Activity['type']): string {
  const h = new Date(ts).getHours();
  const part = h < 11 ? 'Morgen' : h < 14 ? 'Mittags' : h < 18 ? 'Nachmittags' : h < 22 ? 'Abend' : 'Nacht';
  return `${part}${type === 'run' ? 'lauf' : 'spaziergang'}`;
}

class SessionController {
  private initialized = false;
  private lastPos: LngLat | null = null;
  private lastGeomPos: LngLat | null = null;
  private lastGeomT = 0;
  private pendingPoints: StoredPoint[] = [];
  private pointsTimer: number | null = null;
  private snapshotTimer: number | null = null;
  private districtTimer: number | null = null;
  private distSinceFlush = 0;
  private window: { d: number; a: number }[] = [];
  private neulandM = 0;
  private session = emptySession();
  private sessionPushTimer: number | null = null;
  private lastStorePush = 0;
  private dataCenter: LngLat | null = null;
  private replaying = false;
  private silentDiscoveries = false;
  private tickTimer: number | null = null;

  /* ------------------------------------------- lifecycle ------------------------------------------- */

  async init() {
    if (this.initialized) return;
    this.initialized = true;
    geoEngine.onChange((c) => this.onEngineChange(c));

    const acts = await getAllActivities();
    S().setActivities(acts.map(toMeta));
    this.ensureQuestWeek();

    const start = S().position ?? BERLIN_CENTER;
    this.lastPos = start;
    S().setPosition(start);
    positionBus.emit({ pos: start, heading: 0, source: 'sim', smooth: false });

    await this.loadGeometry();
    if (!geoEngine.hasAnyExploration()) {
      this.revealHere(start);
    }
    void this.loadAreaData(start);
    void this.refreshDynamicFog();
    this.tickTimer = window.setInterval(() => {
      this.ensureQuestWeek();
      void this.refreshDynamicFog();
    }, 15 * 60_000);
  }

  dispose() {
    if (this.tickTimer) clearInterval(this.tickTimer);
  }

  private async loadGeometry() {
    const mode = engineMode();
    const snap = await loadSnapshot();
    if (snap && snap.mode === mode && snap.tiles.length) {
      S().setEngineBusy('Nebelkarte wird geladen …');
      await new Promise((r) => setTimeout(r, 30));
      geoEngine.load(snap.tiles);
      S().setEngineBusy(null);
      return;
    }
    await this.rebuildFromPoints();
  }

  async rebuildFromPoints() {
    S().setEngineBusy('Nebel wird neu berechnet …');
    await new Promise((r) => setTimeout(r, 40));
    const pts = await getAllPoints();
    geoEngine.rebuild(pts, freshCutoff());
    this.lastGeomPos = null;
    S().setEngineBusy(null);
    this.scheduleSnapshot();
  }

  private revealHere(p: LngLat) {
    geoEngine.addSegment(null, p, true);
    this.queuePoint({ lng: p.lng, lat: p.lat, t: Date.now() });
    this.lastGeomPos = p;
    this.lastGeomT = Date.now();
  }

  async loadAreaData(center: LngLat) {
    this.dataCenter = center;
    const [lm, ds] = await Promise.all([loadLandmarks(center), loadDistricts(center)]);
    S().setLandmarks(lm.data, lm.source);
    S().setDistricts(ds.data, ds.source);
    this.computeDistricts(true);
    if (lm.source === 'offline') S().toast('Offline: Wahrzeichen aus dem lokalen Stadt-Datensatz geladen');
  }

  async refreshDynamicFog() {
    const pos = S().position ?? BERLIN_CENTER;
    const weather = await fetchWeather(pos);
    const resolved = resolveDynamicFog(new Date(), weather);
    S().setResolvedFog(resolved, weather ? `${weather.label}, ${Math.round(weather.temperature)}°C` : null);
  }

  /* -------------------------------------------- position ------------------------------------------- */

  onPosition(p: LngLat, opts: { source: 'sim' | 'gps'; accuracy?: number; smooth?: boolean } = { source: 'sim' }) {
    const now = Date.now();
    const prev = this.lastPos;
    const dist = prev ? haversine(prev, p) : 0;
    const heading = prev && dist > 0.3 ? bearingTo(prev, p) : S().heading;

    if (opts.source === 'gps' && opts.accuracy && opts.accuracy > 60) return; // too inaccurate
    if (opts.source === 'gps' && prev && dist < Math.min(4, (opts.accuracy ?? 0) * 0.3)) return; // jitter

    const teleport = dist > 1500;
    this.lastPos = p;
    positionBus.emit({ pos: p, heading, source: opts.source, smooth: opts.smooth ?? opts.source === 'gps' });

    if (now - this.lastStorePush > 220) {
      this.lastStorePush = now;
      S().setPosition(p, heading);
      local.setLastPos(p);
    }

    if (teleport) {
      this.lastGeomPos = null;
      this.window = [];
      this.neulandM = 0;
      if (this.dataCenter && haversine(this.dataCenter, p) > 5000) void this.loadAreaData(p);
    }

    // geometry: add a capsule every STEP_M meters
    const gd = this.lastGeomPos ? haversine(this.lastGeomPos, p) : Infinity;
    if (gd >= STEP_M) {
      const connect = this.lastGeomPos && gd < 200 && now - this.lastGeomT < 180_000 ? this.lastGeomPos : null;
      geoEngine.addSegment(connect, p, true);
      this.queuePoint({ lng: p.lng, lat: p.lat, t: now });
      this.lastGeomPos = p;
      this.lastGeomT = now;
    }

    if (!teleport) {
      this.distSinceFlush += dist;
      if (this.session.active) {
        this.session.distanceM += dist;
        const lp = this.session.points[this.session.points.length - 1];
        if (!lp || haversine({ lng: lp[0], lat: lp[1] }, p) >= 3) this.session.points.push([p.lng, p.lat, now]);
        this.pushSession();
      }
    }

    this.checkLandmarks(p);
    this.checkMystery(p);
  }

  private queuePoint(pt: StoredPoint) {
    this.pendingPoints.push(pt);
    if (this.pointsTimer === null) {
      this.pointsTimer = window.setTimeout(() => {
        this.pointsTimer = null;
        const batch = this.pendingPoints;
        this.pendingPoints = [];
        void addPoints(batch);
      }, 2500);
    }
  }

  private scheduleSnapshot() {
    if (this.snapshotTimer !== null) clearTimeout(this.snapshotTimer);
    this.snapshotTimer = window.setTimeout(() => {
      this.snapshotTimer = null;
      void saveSnapshot(engineMode(), geoEngine.serialize());
    }, 4000);
  }

  private onEngineChange(c: EngineChange) {
    this.scheduleSnapshot();
    this.scheduleDistricts();
    if (c.rebuilt) {
      this.distSinceFlush = 0;
      return;
    }
    const d = this.distSinceFlush;
    this.distSinceFlush = 0;
    if (this.replaying) return;
    this.window.push({ d, a: Math.max(0, c.areaDelta) });
    let sumD = 0;
    let sumA = 0;
    for (let i = this.window.length - 1; i >= 0; i--) {
      sumD += this.window[i].d;
      sumA += this.window[i].a;
      if (sumD > 50) {
        this.window = this.window.slice(i);
        break;
      }
    }
    let isNew = false;
    if (sumD >= 8) {
      // A fully new 70 m-wide corridor yields ~70 m² per metre travelled.
      const ratio = sumA / (sumD * 70);
      if (ratio > 0.3) {
        this.neulandM += d;
        isNew = true;
      } else if (ratio < 0.12) this.neulandM = 0;
    }
    if (this.session.active) {
      const mult = multiplierFor(this.neulandM);
      this.session.multiplier = mult;
      this.session.maxMultiplier = Math.max(this.session.maxMultiplier, mult);
      this.session.newAreaM2 += Math.max(0, c.areaDelta);
      if (isNew) this.session.newTerrainM += d;
      this.session.xp += (d / 10) * mult + Math.max(0, c.areaDelta) / 150;
      this.pushSession(true);
    }
  }

  private pushSession(force = false) {
    if (force) {
      S().setSession({ ...this.session, points: this.session.points });
      return;
    }
    if (this.sessionPushTimer !== null) return;
    this.sessionPushTimer = window.setTimeout(() => {
      this.sessionPushTimer = null;
      S().setSession({ ...this.session, points: this.session.points });
    }, 250);
  }

  /* -------------------------------------------- districts ------------------------------------------- */

  private scheduleDistricts() {
    if (this.districtTimer !== null) return;
    this.districtTimer = window.setTimeout(() => {
      this.districtTimer = null;
      this.computeDistricts(false);
    }, 2200);
  }

  computeDistricts(silent: boolean) {
    const { districts } = S();
    const res: Record<string, DistrictProgress> = {};
    const progress = { ...S().progress, crests: { ...S().progress.crests } };
    let crestChanged = false;
    for (const d of districts) {
      const f: Feature<Polygon | MultiPolygon> = { type: 'Feature', geometry: d.geometry, properties: {} };
      const explored = geoEngine.exploredWithin(f, d.bbox);
      const pct = d.areaM2 > 0 ? Math.min(100, (explored / d.areaM2) * 100) : 0;
      res[d.id] = { exploredM2: explored, pct };
      const level = pct >= 100 ? 3 : pct >= 50 ? 2 : pct >= 25 ? 1 : 0;
      const before = progress.crests[d.id] ?? 0;
      if (level > before) {
        progress.crests[d.id] = level;
        crestChanged = true;
        if (!silent) S().celebrate({ kind: 'crest', district: d.name, level });
      }
    }
    if (crestChanged) S().setProgress(progress);
    S().setDistrictProgress(res, geoEngine.totalArea);
  }

  /* ------------------------------------------- landmarks -------------------------------------------- */

  private checkLandmarks(p: LngLat) {
    const { landmarks, progress } = S();
    for (const lm of landmarks) {
      if (progress.discovered[lm.id]) continue;
      if (Math.abs(lm.lat - p.lat) > 0.001 || Math.abs(lm.lng - p.lng) > 0.0018) continue;
      if (haversine(lm, p) <= DISCOVER_M) this.discover(lm);
    }
  }

  private discover(lm: Landmark) {
    const st = S();
    const progress = {
      ...st.progress,
      xp: st.progress.xp + LANDMARK_XP,
      discovered: { ...st.progress.discovered, [lm.id]: { id: lm.id, name: lm.name, kind: lm.kind, at: Date.now() } }
    };
    st.setProgress(progress);
    // the fog lifts around the landmark (50 m + soft fringe)
    geoEngine.addSegment(null, lm, true, 15);
    this.queuePoint({ lng: lm.lng, lat: lm.lat, t: Date.now(), bonus: 15 });
    if (this.session.active) {
      this.session.landmarks.push(lm.id);
      this.pushSession(true);
    }
    if (!this.silentDiscoveries) this.bumpQuest({ landmarks: 1 });
    if (!this.silentDiscoveries) {
      st.celebrate({ kind: 'landmark', landmark: lm, xp: LANDMARK_XP });
      if (navigator.vibrate) navigator.vibrate([40, 60, 120]);
    }
  }

  /* -------------------------------------------- mystery -------------------------------------------- */

  generateMystery(radiusKm: number): boolean {
    const origin = S().position ?? BERLIN_CENTER;
    const rnd = seededRandom(Date.now() & 0xffffffff);
    let best: LngLat | null = null;
    for (let i = 0; i < 60; i++) {
      const d = radiusKm * 1000 * (0.55 + rnd() * 0.45);
      const p = destination(origin, d, rnd() * 360);
      if (!geoEngine.isExplored(p)) {
        best = p;
        break;
      }
      best = best ?? p;
    }
    if (!best) return false;
    S().setMystery({ ...best, radiusKm, createdAt: Date.now() });
    S().toast(`Mystery Drop platziert – ${radiusKm} km Radius`, 'neon');
    return true;
  }

  clearMystery() {
    S().setMystery(null);
  }

  private checkMystery(p: LngLat) {
    const m = S().mystery;
    if (!m) return;
    if (haversine(m, p) > MYSTERY_ARRIVE_M) return;
    const st = S();
    st.setMystery(null);
    st.setProgress({ ...st.progress, xp: st.progress.xp + MYSTERY_XP, mysteriesFound: st.progress.mysteriesFound + 1 });
    this.bumpQuest({ mysteries: 1 });
    geoEngine.addSegment(null, p, true, 25);
    this.queuePoint({ lng: p.lng, lat: p.lat, t: Date.now(), bonus: 25 });
    st.celebrate({ kind: 'mystery', xp: MYSTERY_XP });
  }

  /* --------------------------------------------- quests --------------------------------------------- */

  private ensureQuestWeek() {
    const q = S().quests;
    if (q.weekKey !== weekKey(Date.now())) S().setQuests(freshQuestState());
  }

  private bumpQuest(delta: { newTerrainM?: number; landmarks?: number; maxMultiplier?: number; activities?: number; mysteries?: number; distanceM?: number }) {
    this.ensureQuestWeek();
    const st = S();
    const q = { ...st.quests };
    q.newTerrainM += delta.newTerrainM ?? 0;
    q.landmarks += delta.landmarks ?? 0;
    q.activities += delta.activities ?? 0;
    q.mysteries += delta.mysteries ?? 0;
    q.distanceM += delta.distanceM ?? 0;
    if (delta.maxMultiplier) q.maxMultiplier = Math.max(q.maxMultiplier, delta.maxMultiplier);
    let xpGain = 0;
    const completed = [...q.completed];
    for (const def of QUESTS) {
      if (completed.includes(def.id)) continue;
      if (def.value(q) >= def.target) {
        completed.push(def.id);
        xpGain += def.xp;
        if (!this.silentDiscoveries) st.celebrate({ kind: 'quest', title: def.title, xp: def.xp });
      }
    }
    q.completed = completed;
    st.setQuests(q);
    if (xpGain) st.setProgress({ ...S().progress, xp: S().progress.xp + xpGain });
  }

  /* --------------------------------------------- session -------------------------------------------- */

  startSession() {
    if (this.session.active) return;
    this.session = { ...emptySession(), active: true, startedAt: Date.now() };
    const p = this.lastPos;
    if (p) this.session.points.push([p.lng, p.lat, Date.now()]);
    this.neulandM = 0;
    this.window = [];
    S().setSession({ ...this.session });
    S().setFollow(true);
    if (navigator.vibrate) navigator.vibrate(60);
  }

  async stopSession() {
    if (!this.session.active) return;
    const s = this.session;
    this.session = emptySession();
    S().setSession(emptySession());
    const endedAt = Date.now();
    const durationS = Math.max(1, Math.round((endedAt - s.startedAt) / 1000));
    if (s.distanceM < 10) {
      S().toast('Aktivität zu kurz – nicht gespeichert');
      return;
    }
    const kmh = s.distanceM / 1000 / (durationS / 3600);
    const type: Activity['type'] = kmh > 7.5 ? 'run' : 'walk';
    const xp = Math.round(s.xp);
    const activity: Activity = {
      id: uid('act'),
      type,
      name: activityName(s.startedAt, type),
      startedAt: s.startedAt,
      endedAt,
      durationS,
      distanceM: s.distanceM,
      newAreaM2: s.newAreaM2,
      newTerrainM: s.newTerrainM,
      xp,
      maxMultiplier: s.maxMultiplier,
      landmarks: s.landmarks,
      points: s.points,
      source: S().simulator.source === 'gps' ? 'live' : 'simulator'
    };
    await this.commitActivity(activity, false);
    S().celebrate({ kind: 'summary', activity: toMeta(activity) });
  }

  private async commitActivity(activity: Activity, silent: boolean) {
    await saveActivity(activity);
    const st = S();
    st.setActivities([toMeta(activity), ...st.activities].sort((a, b) => b.startedAt - a.startedAt));
    st.setProgress({
      ...S().progress,
      xp: S().progress.xp + activity.xp,
      maxMultiplierEver: Math.max(S().progress.maxMultiplierEver, activity.maxMultiplier)
    });
    const day = dayKey(activity.startedAt);
    if (!S().streak.days.includes(day)) st.setStreak({ days: [...S().streak.days, day].sort() });
    if (weekKey(activity.startedAt) === weekKey(Date.now())) {
      this.bumpQuest({
        activities: 1,
        distanceM: activity.distanceM,
        newTerrainM: activity.newTerrainM,
        maxMultiplier: activity.maxMultiplier
      });
    }
    this.checkBadges(silent);
  }

  checkBadges(silent: boolean) {
    const st = S();
    const stats = aggregate(st.activities, st.progress);
    const tiers: Record<string, Tier> = { ...st.progress.badgeTiers };
    let changed = false;
    for (const b of BADGES) {
      const t = tierFor(b, stats);
      if (t > (tiers[b.key] ?? 0)) {
        tiers[b.key] = t;
        changed = true;
        if (!silent) st.celebrate({ kind: 'badge', badgeKey: b.key, tier: t });
      }
    }
    if (changed) st.setProgress({ ...S().progress, badgeTiers: tiers });
  }

  /* ---------------------------------------------- GPX ----------------------------------------------- */

  async importGpx(file: File) {
    const text = await file.text();
    const parsed = parseGpx(text, file.name.replace(/\.gpx$/i, ''));
    const pts = parsed.points;
    const distanceM = trackDistance(pts);
    const durationS = Math.max(1, Math.round((pts[pts.length - 1][2] - pts[0][2]) / 1000));
    const kmh = distanceM / 1000 / (durationS / 3600);
    const activity: Activity = {
      id: uid('gpx'),
      type: 'import',
      name: parsed.name || 'GPX-Import',
      startedAt: pts[0][2],
      endedAt: pts[pts.length - 1][2],
      durationS,
      distanceM,
      newAreaM2: 0,
      newTerrainM: 0,
      xp: Math.round(distanceM / 20),
      maxMultiplier: 1,
      landmarks: [],
      points: pts,
      source: 'gpx'
    };
    S().setTab('map');
    const areaBefore = geoEngine.totalArea;
    const found = await this.replay(pts, activity.name);
    activity.newAreaM2 = Math.max(0, geoEngine.totalArea - areaBefore);
    activity.landmarks = found;
    activity.xp += Math.round(activity.newAreaM2 / 150);
    if (kmh > 7.5) activity.name = `${activity.name} (Lauf)`;
    await this.commitActivity(activity, false);
    S().celebrate({ kind: 'summary', activity: toMeta(activity) });
  }

  /** Animated replay: reveals the fog progressively along a track. Returns discovered landmark ids. */
  replay(points: TrackPoint[], name: string): Promise<string[]> {
    return new Promise((resolve) => {
      this.replaying = true;
      const found: string[] = [];
      const before = new Set(Object.keys(S().progress.discovered));
      const durationMs = Math.min(12_000, Math.max(4_000, points.length * 6));
      const t0 = performance.now();
      let idx = 0;
      let prev: LngLat | null = null;
      let prevT = 0;
      const batch: StoredPoint[] = [];
      S().setReplay({ active: true, progress: 0, name });
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / durationMs);
        const target = Math.floor(k * (points.length - 1));
        while (idx <= target) {
          const [lng, lat, t] = points[idx];
          const p = { lng, lat };
          const d = prev ? haversine(prev, p) : Infinity;
          if (d >= STEP_M || idx === points.length - 1) {
            const connect = prev && d < 250 && t - prevT < 600_000 ? prev : null;
            geoEngine.addSegment(connect, p, true);
            batch.push({ lng, lat, t });
            prev = p;
            prevT = t;
            this.checkLandmarks(p);
          }
          idx++;
        }
        const cur = points[Math.min(points.length - 1, target)];
        const hd = prev && idx > 1 ? bearingTo({ lng: points[Math.max(0, target - 1)][0], lat: points[Math.max(0, target - 1)][1] }, { lng: cur[0], lat: cur[1] }) : 0;
        replayBus.emit({ pos: { lng: cur[0], lat: cur[1] }, heading: hd, source: 'replay', smooth: false });
        S().setReplay({ active: true, progress: k, name });
        if (k < 1) requestAnimationFrame(step);
        else {
          geoEngine.flush();
          void addPoints(batch);
          this.replaying = false;
          for (const id of Object.keys(S().progress.discovered)) if (!before.has(id)) found.push(id);
          window.setTimeout(() => S().setReplay(null), 600);
          resolve(found);
        }
      };
      requestAnimationFrame(step);
    });
  }

  /* ------------------------------------------- demo data -------------------------------------------- */

  async loadDemoData() {
    S().setEngineBusy('Test-Daten werden erzeugt …');
    await new Promise((r) => setTimeout(r, 40));
    const center = S().position ?? BERLIN_CENTER;
    const rnd = seededRandom(20261212);
    const now = Date.now();
    const plan: { daysAgo: number; km: number; kmh: number }[] = [
      { daysAgo: 1, km: 5.4, kmh: 10.8 },
      { daysAgo: 2, km: 3.1, kmh: 5.2 },
      { daysAgo: 3, km: 6.2, kmh: 11.4 },
      { daysAgo: 6, km: 2.4, kmh: 4.9 },
      { daysAgo: 9, km: 8.1, kmh: 11.9 },
      { daysAgo: 13, km: 4.0, kmh: 5.4 },
      { daysAgo: 205, km: 4.5, kmh: 10.2 },
      { daysAgo: 240, km: 3.6, kmh: 5.0 }
    ];
    const grid = rnd() * 90;
    const acts: Activity[] = [];
    const allPts: StoredPoint[] = [];
    for (const pl of plan) {
      const start = new Date(now - pl.daysAgo * DAY_MS);
      start.setHours(7 + Math.floor(rnd() * 12), Math.floor(rnd() * 60), 0, 0);
      let pos = destination(center, 200 + rnd() * 900, rnd() * 360);
      let heading = grid + Math.floor(rnd() * 4) * 90;
      let t = start.getTime();
      const pts: TrackPoint[] = [[pos.lng, pos.lat, t]];
      let dist = 0;
      const speed = pl.kmh / 3.6;
      while (dist < pl.km * 1000) {
        const seg = 60 + rnd() * 140;
        const steps = Math.ceil(seg / 8);
        for (let i = 0; i < steps; i++) {
          // stay within ~2.2 km of the centre by steering back
          pos = destination(pos, seg / steps, heading);
          dist += seg / steps;
          t += ((seg / steps) / speed) * 1000;
          pts.push([pos.lng, pos.lat, Math.round(t)]);
        }
        const away = haversine(center, pos) > 2200;
        const turn = rnd();
        if (away) heading = bearingTo(pos, center) + (rnd() - 0.5) * 40;
        else if (turn < 0.38) heading += 90;
        else if (turn < 0.76) heading -= 90;
      }
      const durationS = Math.round((t - start.getTime()) / 1000);
      const type: Activity['type'] = pl.kmh > 7.5 ? 'run' : 'walk';
      acts.push({
        id: uid('demo'),
        type,
        name: activityName(start.getTime(), type),
        startedAt: start.getTime(),
        endedAt: Math.round(t),
        durationS,
        distanceM: dist,
        newAreaM2: dist * 38,
        newTerrainM: dist * 0.55,
        xp: Math.round(dist / 9),
        maxMultiplier: pl.km > 5 ? 3 : 2,
        landmarks: [],
        points: pts,
        source: 'demo'
      });
      pts.forEach(([lng, lat, tt]) => allPts.push({ lng, lat, t: tt }));
    }
    await addPoints(allPts);
    this.silentDiscoveries = true;
    for (const a of acts) {
      for (const [lng, lat] of a.points) {
        const before = Object.keys(S().progress.discovered).length;
        this.checkLandmarks({ lng, lat });
        if (Object.keys(S().progress.discovered).length > before) {
          const ids = Object.keys(S().progress.discovered);
          a.landmarks.push(ids[ids.length - 1]);
        }
      }
      await this.commitActivity(a, true);
    }
    this.silentDiscoveries = false;
    await this.rebuildFromPoints();
    this.computeDistricts(true);
    S().toast(`${acts.length} Demo-Aktivitäten geladen`, 'neon');
  }

  async resetAll() {
    S().setEngineBusy('Daten werden zurückgesetzt …');
    await clearGeoData();
    S().setActivities([]);
    S().setProgress({ ...defaultProgress });
    S().setStreak({ days: [] });
    S().setQuests(freshQuestState());
    S().setMystery(null);
    geoEngine.reset();
    geoEngine.flush(true);
    this.lastGeomPos = null;
    const p = S().position ?? BERLIN_CENTER;
    this.revealHere(p);
    geoEngine.flush();
    this.computeDistricts(true);
    S().setEngineBusy(null);
    S().toast('Alle Daten wurden zurückgesetzt');
  }

  /** Called when hardcore mode or the time-lapse slider changes. */
  async onRegrowSettingsChanged() {
    await this.rebuildFromPoints();
  }
}

export const controller = new SessionController();
