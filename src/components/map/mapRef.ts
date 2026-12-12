import type { Map as MLMap } from 'maplibre-gl';

let instance: MLMap | null = null;

export function setMapInstance(m: MLMap | null) {
  instance = m;
}

export function getMap(): MLMap | null {
  return instance;
}
