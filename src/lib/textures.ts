import { seededRandom } from './geo';

/**
 * Procedural, seamlessly tiling textures for the fog styles and the toy-world map.
 * Generated once on demand and registered via map.addImage (geo-anchored fill-patterns).
 */

type RGBA = [number, number, number, number];

function makePeriodicNoise(period: number, seed: number) {
  const rnd = seededRandom(seed);
  const grid = new Float32Array(period * period);
  for (let i = 0; i < grid.length; i++) grid[i] = rnd();
  const fade = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = ((xi % period) + period) % period, y0 = ((yi % period) + period) % period;
    const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
    const a = grid[y0 * period + x0], b = grid[y0 * period + x1];
    const c = grid[y1 * period + x0], d = grid[y1 * period + x1];
    const u = fade(xf), v = fade(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/** Fractal Brownian motion that tiles over `size` pixels. */
function fbmField(size: number, basePeriod: number, octaves: number, seed: number): Float32Array {
  const out = new Float32Array(size * size);
  const layers = Array.from({ length: octaves }, (_, o) => makePeriodicNoise(basePeriod * 2 ** o, seed + o * 101));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let amp = 1, sum = 0, norm = 0;
      for (let o = 0; o < octaves; o++) {
        const p = basePeriod * 2 ** o;
        sum += layers[o]((x / size) * p, (y / size) * p) * amp;
        norm += amp;
        amp *= 0.5;
      }
      out[y * size + x] = sum / norm;
    }
  }
  return out;
}

function toImageData(size: number, fn: (x: number, y: number, i: number) => RGBA): ImageData {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const [r, g, b, a] = fn(x, y, i);
      data[i * 4] = r;
      data[i * 4 + 1] = g;
      data[i * 4 + 2] = b;
      data[i * 4 + 3] = a;
    }
  }
  return new ImageData(data, size, size);
}

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D nicht verfügbar');
  return [c, ctx];
}

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

function cloudsTexture(): ImageData {
  const size = 256;
  const n = fbmField(size, 4, 5, 11);
  const shade = fbmField(size, 2, 3, 77);
  return toImageData(size, (_x, _y, i) => {
    const v = Math.pow(n[i], 1.3);
    const s = shade[i];
    const base = 205 + v * 50 - (1 - s) * 30;
    return [clamp255(base - 6), clamp255(base - 2), clamp255(base + 6), 255];
  });
}

function snowTexture(): ImageData {
  const size = 256;
  const n = fbmField(size, 4, 4, 23);
  const drift = fbmField(size, 2, 3, 51);
  const rnd = seededRandom(5);
  const sparkle = new Uint8Array(size * size);
  for (let k = 0; k < 220; k++) sparkle[Math.floor(rnd() * size) * size + Math.floor(rnd() * size)] = 1;
  return toImageData(size, (_x, _y, i) => {
    const v = n[i] * 0.6 + drift[i] * 0.4;
    const ridge = Math.abs(Math.sin(v * 18)) < 0.12 ? -14 : 0;
    let r = 228 + v * 26 + ridge, g = 236 + v * 18 + ridge, b = 248 + v * 7 + ridge;
    if (sparkle[i]) { r = 255; g = 255; b = 255; }
    return [clamp255(r), clamp255(g), clamp255(b), 255];
  });
}

function topoTexture(): ImageData {
  const size = 256;
  const n = fbmField(size, 3, 4, 91);
  return toImageData(size, (_x, _y, i) => {
    const v = n[i];
    const f = (v * 14) % 1;
    const line = f < 0.07 || f > 0.96 ? 1 : 0;
    const base = 58 + v * 22;
    const r = base + 8 + line * 70, g = base + 10 + line * 64, b = base + line * 40;
    return [clamp255(r), clamp255(g), clamp255(b), 255];
  });
}

const LEAF_COLORS = ['#E8A317', '#C8641E', '#A8321C', '#7A4A23', '#D98C1F', '#B5451B'];

function drawLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.bezierCurveTo(s * 0.9, -s * 0.5, s * 0.7, s * 0.6, 0, s);
  ctx.bezierCurveTo(-s * 0.7, s * 0.6, -s * 0.9, -s * 0.5, 0, -s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,25,10,0.55)';
  ctx.lineWidth = Math.max(0.6, s * 0.08);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.9);
  ctx.lineTo(0, s * 1.25);
  ctx.stroke();
  ctx.restore();
}

function leavesTexture(): ImageData {
  const size = 256;
  const [, ctx] = canvas(size);
  const n = fbmField(size, 4, 3, 13);
  const bg = toImageData(size, (_x, _y, i) => {
    const v = n[i];
    return [clamp255(110 + v * 50), clamp255(60 + v * 30), clamp255(22 + v * 12), 255];
  });
  ctx.putImageData(bg, 0, 0);
  const rnd = seededRandom(42);
  for (let k = 0; k < 170; k++) {
    const x = rnd() * size, y = rnd() * size;
    const s = 5 + rnd() * 9;
    const rot = rnd() * Math.PI * 2;
    const col = LEAF_COLORS[Math.floor(rnd() * LEAF_COLORS.length)];
    // draw with wrap-around so the pattern tiles seamlessly
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) drawLeaf(ctx, x + dx, y + dy, s, rot, col);
  }
  return ctx.getImageData(0, 0, size, size);
}

function studsTexture(): ImageData {
  const size = 64;
  const [, ctx] = canvas(size);
  ctx.fillStyle = '#3FA34D';
  ctx.fillRect(0, 0, size, size);
  const cell = 32;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const cx = x * cell + cell / 2, cy = y * cell + cell / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 3, 10, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 11);
      g.addColorStop(0, '#8FE39A');
      g.addColorStop(1, '#3B9447');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
  return ctx.getImageData(0, 0, size, size);
}

function studsGreyTexture(): ImageData {
  const size = 64;
  const [, ctx] = canvas(size);
  ctx.fillStyle = '#D9D4C7';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const cx = x * 32 + 16, cy = y * 32 + 16;
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ECE8DD';
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return ctx.getImageData(0, 0, size, size);
}

function leafIcon(color: string): ImageData {
  const size = 32;
  const [, ctx] = canvas(size);
  drawLeaf(ctx, 16, 15, 11, 0.4, color);
  return ctx.getImageData(0, 0, size, size);
}

function medalIcon(): ImageData {
  const size = 72;
  const [, ctx] = canvas(size);
  const cx = 36, cy = 36;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + 5, 28, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(10, 6, 62, 66);
  g.addColorStop(0, '#FFF3B0');
  g.addColorStop(0.35, '#F7C948');
  g.addColorStop(0.7, '#C08A12');
  g.addColorStop(1, '#7A5208');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFE58A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.stroke();
  // stylised landmark (tower) emblem
  ctx.fillStyle = '#7A5208';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 15);
  ctx.lineTo(cx + 5, cy - 4);
  ctx.lineTo(cx + 9, cy + 14);
  ctx.lineTo(cx - 9, cy + 14);
  ctx.lineTo(cx - 5, cy - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFF3B0';
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  const shine = ctx.createLinearGradient(cx - 20, cy - 26, cx + 6, cy);
  shine.addColorStop(0, 'rgba(255,255,255,0.65)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.beginPath();
  ctx.ellipse(cx - 9, cy - 12, 12, 7, -0.6, 0, Math.PI * 2);
  ctx.fill();
  return ctx.getImageData(0, 0, size, size);
}

function unknownIcon(): ImageData {
  const size = 56;
  const [, ctx] = canvas(size);
  const cx = 28, cy = 28;
  const g = ctx.createRadialGradient(cx, cy - 4, 2, cx, cy, 22);
  g.addColorStop(0, 'rgba(40,44,56,0.95)');
  g.addColorStop(1, 'rgba(14,15,20,0.95)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,255,0,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#C8FF00';
  ctx.font = '900 italic 24px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', cx, cy + 1);
  return ctx.getImageData(0, 0, size, size);
}

export const LEAF_ICON_IDS = ['leaf-0', 'leaf-1', 'leaf-2', 'leaf-3'];

const generators: Record<string, () => ImageData> = {
  'tex-clouds': cloudsTexture,
  'tex-snow': snowTexture,
  'tex-topo': topoTexture,
  'tex-leaves': leavesTexture,
  'tex-studs': studsTexture,
  'tex-studs-grey': studsGreyTexture,
  'leaf-0': () => leafIcon('#E8A317'),
  'leaf-1': () => leafIcon('#C8641E'),
  'leaf-2': () => leafIcon('#A8321C'),
  'leaf-3': () => leafIcon('#8A5A2B'),
  'lm-medal': medalIcon,
  'lm-unknown': unknownIcon
};

const cache = new Map<string, ImageData>();

export function getTexture(id: string): ImageData | null {
  const gen = generators[id];
  if (!gen) return null;
  let img = cache.get(id);
  if (!img) {
    img = gen();
    cache.set(id, img);
  }
  return img;
}

export const TEXTURE_IDS = Object.keys(generators);
