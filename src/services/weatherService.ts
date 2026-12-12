import type { LngLat, ResolvedFogStyle } from '../types';

export interface WeatherInfo {
  code: number;
  temperature: number;
  label: string;
  fetchedAt: number;
}

let cache: { key: string; info: WeatherInfo } | null = null;

function labelFor(code: number): string {
  if (code === 0) return 'Klar';
  if (code <= 3) return 'Bewölkt';
  if (code === 45 || code === 48) return 'Nebel';
  if (code >= 51 && code <= 67) return 'Regen';
  if (code >= 71 && code <= 77) return 'Schnee';
  if (code >= 80 && code <= 82) return 'Schauer';
  if (code === 85 || code === 86) return 'Schneeschauer';
  if (code >= 95) return 'Gewitter';
  return 'Wechselhaft';
}

export async function fetchWeather(p: LngLat): Promise<WeatherInfo | null> {
  const key = `${p.lat.toFixed(1)},${p.lng.toFixed(1)}`;
  if (cache && cache.key === key && Date.now() - cache.info.fetchedAt < 30 * 60_000) return cache.info;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(3)}&longitude=${p.lng.toFixed(3)}&current=weather_code,temperature_2m`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as { current?: { weather_code?: number; temperature_2m?: number } };
    const code = json.current?.weather_code ?? 0;
    const info: WeatherInfo = { code, temperature: json.current?.temperature_2m ?? 0, label: labelFor(code), fetchedAt: Date.now() };
    cache = { key, info };
    return info;
  } catch {
    return null;
  }
}

/** Dynamic fog: weather first (snow / rain & fog), then the season of the given date. */
export function resolveDynamicFog(date: Date, weather: WeatherInfo | null): ResolvedFogStyle {
  if (weather) {
    const c = weather.code;
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
    if (c === 45 || c === 48 || (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95) return 'clouds';
  }
  const m = date.getMonth() + 1;
  if (m === 12 || m <= 2) return 'snow';
  if (m >= 9 && m <= 11) return 'leaves';
  return 'plain';
}
