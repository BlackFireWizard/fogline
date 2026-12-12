import { destination, haversine, bearingTo } from '../lib/geo';
import { useAppStore } from '../store/useAppStore';
import type { LngLat } from '../types';
import { positionBus } from './positionBus';
import { controller } from './sessionController';
import { routeOnFoot } from './routingService';

const S = () => useAppStore.getState();

/**
 * WALK SIMULATOR
 * Drives the avatar with WASD/arrow keys, an on-screen joystick or click-to-walk paths.
 * Movement is relative to the current map bearing so "up" always means "up on screen".
 */
class WalkSimulator {
  private keys = new Set<string>();
  private joy = { x: 0, y: 0 };
  private path: LngLat[] = [];
  private raf: number | null = null;
  private lastT = 0;
  private running = false;
  private routeToken = 0;

  start() {
    if (this.running) return;
    this.running = true;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.keys.clear();
    this.cancelPath();
  }

  setJoystick(x: number, y: number) {
    this.joy = { x, y };
    if ((x !== 0 || y !== 0) && this.path.length) this.cancelPath();
  }

  get hasPath() {
    return this.path.length > 0;
  }

  cancelPath() {
    this.path = [];
    this.routeToken++;
    if (S().simulator.walkTarget) S().patchSimulator({ walkTarget: null });
  }

  async walkTo(target: LngLat) {
    const from = positionBus.last?.pos ?? S().position;
    if (!from) return;
    const { followRoads } = S().simulator;
    const token = ++this.routeToken;
    let path: LngLat[] = [from, target];
    if (followRoads && haversine(from, target) > 40) {
      S().toast('Route wird berechnet …');
      path = await routeOnFoot(from, target);
      if (token !== this.routeToken) return; // a newer tap superseded this one
    }
    path.shift(); // drop the current position
    this.path = path;
    S().patchSimulator({ walkTarget: target });
    const dist = path.reduce((acc, p, i) => acc + haversine(i ? path[i - 1] : from, p), 0);
    const mins = Math.max(1, Math.round(dist / (S().simulator.speedKmh / 3.6) / 60));
    S().toast(`Los geht’s · ${Math.round(dist)} m · ca. ${mins} min`, 'neon');
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      this.keys.add(k);
      if (this.path.length) this.cancelPath();
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onBlur = () => this.keys.clear();

  private loop = (t: number) => {
    if (!this.running) return;
    const dt = Math.min(0.1, (t - this.lastT) / 1000);
    this.lastT = t;
    // read the live (unthrottled) position – the store copy is only refreshed every ~220 ms
    const pos = positionBus.last?.pos ?? S().position;
    if (pos && S().simulator.source === 'sim') {
      const speed = S().simulator.speedKmh / 3.6;
      let vx = this.joy.x;
      let vy = -this.joy.y;
      if (this.keys.has('w') || this.keys.has('arrowup')) vy += 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) vy -= 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) vx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) vx += 1;
      const mag = Math.hypot(vx, vy);
      if (mag > 0.05) {
        const n = Math.min(1, mag);
        const screenAngle = (Math.atan2(vx, vy) * 180) / Math.PI; // 0 = up
        const bearing = S().mapBearing + screenAngle;
        const next = destination(pos, speed * dt * n, bearing);
        controller.onPosition(next, { source: 'sim', smooth: false });
      } else if (this.path.length) {
        let remaining = speed * dt;
        let cur = pos;
        while (remaining > 0 && this.path.length) {
          const tgt = this.path[0];
          const d = haversine(cur, tgt);
          if (d <= remaining) {
            cur = tgt;
            remaining -= d;
            this.path.shift();
          } else {
            cur = destination(cur, remaining, bearingTo(cur, tgt));
            remaining = 0;
          }
        }
        controller.onPosition(cur, { source: 'sim', smooth: false });
        if (!this.path.length) S().patchSimulator({ walkTarget: null });
      }
    }
    this.raf = requestAnimationFrame(this.loop);
  };
}

export const walkSimulator = new WalkSimulator();

/** HARDWARE GPS via navigator.geolocation.watchPosition */
class GpsSource {
  private watchId: number | null = null;

  start(): boolean {
    if (!('geolocation' in navigator)) {
      S().patchSimulator({ gpsError: 'Dieses Gerät unterstützt keine Standortbestimmung.' });
      return false;
    }
    this.stop();
    S().patchSimulator({ gpsError: null });
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        S().patchSimulator({ gpsError: null });
        controller.onPosition(
          { lng: pos.coords.longitude, lat: pos.coords.latitude },
          { source: 'gps', accuracy: pos.coords.accuracy, smooth: true }
        );
      },
      (err) => {
        const msg =
          err.code === err.PERMISSION_DENIED
            ? 'Standortzugriff verweigert. Bitte in den Browser-Einstellungen erlauben.'
            : err.code === err.TIMEOUT
              ? 'GPS-Zeitüberschreitung – suche weiter …'
              : 'GPS-Signal nicht verfügbar.';
        S().patchSimulator({ gpsError: msg });
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20_000 }
    );
    return true;
  }

  stop() {
    if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
  }
}

export const gpsSource = new GpsSource();

export function enableGps() {
  walkSimulator.cancelPath();
  S().patchSimulator({ source: 'gps' });
  gpsSource.start();
  S().toast('Echtes GPS aktiv', 'neon');
}

export function enableSimulator() {
  gpsSource.stop();
  S().patchSimulator({ source: 'sim', gpsError: null });
  S().toast('Walk-Simulator aktiv');
}
