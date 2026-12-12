import { bearingTo, destination, haversine } from '../lib/geo';
import type { LngLat } from '../types';

export interface LiveFriend {
  id: string;
  name: string;
  color: string;
  initials: string;
  pos: LngLat;
  heading: number;
  speed: number;
  trail: [number, number][];
}

type Listener = (friends: LiveFriend[]) => void;

/** Simulated live friends (Daniel & Hannah) roaming around the user's area with colored trails. */
class FriendsSimulation {
  friends: LiveFriend[] = [];
  private timer: number | null = null;
  private listeners = new Set<Listener>();
  private anchor: LngLat | null = null;

  on(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  start(anchor: LngLat) {
    this.anchor = anchor;
    if (!this.friends.length || haversine(this.friends[0].pos, anchor) > 4000) {
      this.friends = [
        { id: 'daniel', name: 'Daniel', color: '#38BDF8', initials: 'D', pos: destination(anchor, 420, 40), heading: 120, speed: 3.1, trail: [] },
        { id: 'hannah', name: 'Hannah', color: '#F472B6', initials: 'H', pos: destination(anchor, 560, 230), heading: 300, speed: 1.5, trail: [] }
      ];
    }
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.tick(0.25), 250);
  }

  setAnchor(a: LngLat) {
    this.anchor = a;
  }

  stop() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private tick(dt: number) {
    if (!this.anchor) return;
    for (const f of this.friends) {
      // street-like movement: mostly straight, occasional 90° turns, drift back home
      if (Math.random() < 0.012) f.heading += Math.random() < 0.5 ? 90 : -90;
      if (haversine(f.pos, this.anchor) > 1100) f.heading = bearingTo(f.pos, this.anchor) + (Math.random() - 0.5) * 30;
      f.pos = destination(f.pos, f.speed * dt, f.heading);
      const last = f.trail[f.trail.length - 1];
      if (!last || haversine({ lng: last[0], lat: last[1] }, f.pos) > 6) {
        f.trail.push([f.pos.lng, f.pos.lat]);
        if (f.trail.length > 160) f.trail.shift();
      }
    }
    this.listeners.forEach((l) => l(this.friends));
  }
}

export const friendsSim = new FriendsSimulation();
