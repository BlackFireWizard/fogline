import type { LngLat } from '../types';

export interface PositionEvent {
  pos: LngLat;
  heading: number;
  source: 'sim' | 'gps' | 'replay';
  smooth: boolean;
}

type Listener = (e: PositionEvent) => void;

/** Lightweight high-frequency channel (avoids React re-renders for the avatar & camera). */
class Bus {
  private listeners = new Set<Listener>();
  last: PositionEvent | null = null;
  on(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
  emit(e: PositionEvent) {
    this.last = e;
    this.listeners.forEach((l) => l(e));
  }
}

export const positionBus = new Bus();
export const replayBus = new Bus();
