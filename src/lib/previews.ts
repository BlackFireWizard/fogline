import type { HeatMode, MapStyleId, ResolvedFogStyle } from '../types';
import { seededRandom } from './geo';
import { getTexture } from './textures';

/**
 * Procedural preview thumbnails for the map-style, fog and heat sheets.
 * Every preview is a tiny tilted 3D city (streets, river, park, extruded blocks) rendered
 * with the same palettes and textures the real map uses, cached as data URLs.
 */

export const PREVIEW_W = 320;
export const PREVIEW_H = 200;

interface ScenePalette {
  bg: string;
  block: string;
  park: string;
  water: string;
  minor: string;
  major: string;
  glow?: string;
  roofs: string[];
  sideShade: number;
  satellite?: boolean;
  studs?: boolean;
}

const SCENES: Record<MapStyleId, ScenePalette> = {
  standard: { bg: '#0E1016', block: '#14161E', park: '#10201A', water: '#0B1B2B', minor: '#3A3628', major: '#C98A2E', glow: 'rgba(255,170,60,0.35)', roofs: ['#262A36', '#2E3342', '#353B4D'], sideShade: 0.55 },
  satellite: { bg: '#2E3A2A', block: '#4B4A43', park: '#2F5128', water: '#1D3442', minor: 'rgba(210,210,200,0.55)', major: 'rgba(235,235,225,0.75)', roofs: ['#8A8478', '#6F6A61', '#A39C8C', '#5E5A54'], sideShade: 0.6, satellite: true },
  day: { bg: '#F2EFE9', block: '#ECE7DE', park: '#CFE8B4', water: '#A9D3E6', minor: '#FFFFFF', major: '#FFD98A', roofs: ['#E3DDD2', '#D8D0C2', '#EEE9E0'], sideShade: 0.82 },
  palm: { bg: '#1B1240', block: '#22174F', park: '#1F4E5A', water: '#18B7C2', minor: '#FF8A80', major: '#FF6F61', glow: 'rgba(255,111,97,0.5)', roofs: ['#8E4FB5', '#FF9EC4', '#4B2C83'], sideShade: 0.6 },
  toy: { bg: '#3FA34D', block: '#57B861', park: '#2E8B3E', water: '#1E88E5', minor: '#F5F0E1', major: '#FFD600', roofs: ['#E53935', '#1E88E5', '#FDD835', '#FAFAFA'], sideShade: 0.68, studs: true }
};

type Pt = [number, number];

/* ----------------------------------------- scene geometry ----------------------------------------- */

const ANGLE = -0.32;
const SQUASH = 0.62; // vertical squash → pitched "3D" look
const CX = PREVIEW_W / 2;
const CY = PREVIEW_H / 2 + 6;

function toScreen(x: number, y: number): Pt {
  const c = Math.cos(ANGLE), s = Math.sin(ANGLE);
  return [CX + x * c - y * s, CY + (x * s + y * c) * SQUASH];
}

const STREET = 46; // grid spacing in scene units
const MAJOR_EVERY = 3;
const RANGE = 6;

/** Main route along the streets (scene units). */
const ROUTE: Pt[] = [
  [-230, 92], [-138, 92], [-138, 0], [-46, 0], [-46, -46], [46, -46], [46, 46], [138, 46], [138, -92], [230, -92]
];
const ROUTE_ALT: Pt[] = [
  [-230, 0], [-138, 0], [-46, 0], [-46, 92], [46, 92], [46, 46], [138, 46], [138, 138]
];
const ROUTE_ALT2: Pt[] = [
  [-184, -138], [-184, -46], [-46, -46], [46, -46], [46, 46], [92, 46], [92, -138]
];

function pathOf(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const [sx, sy] = toScreen(x, y);
    if (i) ctx.lineTo(sx, sy);
    else ctx.moveTo(sx, sy);
  });
}

function makeCanvas(w = PREVIEW_W, h = PREVIEW_H): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D nicht verfügbar');
  return [c, ctx];
}

function shade(hex: string, k: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = Math.round(((n >> 16) & 255) * k);
  const g = Math.round(((n >> 8) & 255) * k);
  const b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

function textureCanvas(id: string): HTMLCanvasElement | null {
  const img = getTexture(id);
  if (!img) return null;
  const [c, ctx] = makeCanvas(img.width, img.height);
  ctx.putImageData(img, 0, 0);
  return c;
}

function isRiver(x: number, y: number) {
  // river runs diagonally through the lower-right blocks
  return y > 70 && x > 40 && y - x * 0.25 > 95;
}
function isPark(gx: number, gy: number) {
  return (gx === -2 && gy === -2) || (gx === -3 && gy === -2) || (gx === 1 && gy === 1);
}

/* ------------------------------------------- base city -------------------------------------------- */

function drawCity(ctx: CanvasRenderingContext2D, pal: ScenePalette, seed = 7) {
  const rnd = seededRandom(seed);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);

  if (pal.studs) {
    const studs = textureCanvas('tex-studs');
    if (studs) {
      const pat = ctx.createPattern(studs, 'repeat');
      if (pat) {
        pat.setTransform(new DOMMatrix().scale(0.5));
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
      }
    }
  }
  if (pal.satellite) {
    for (let i = 0; i < 2600; i++) {
      const g = 40 + rnd() * 50;
      ctx.fillStyle = `rgba(${g + 10},${g + 20},${g},${0.25 + rnd() * 0.3})`;
      ctx.fillRect(rnd() * PREVIEW_W, rnd() * PREVIEW_H, 1 + rnd() * 3, 1 + rnd() * 3);
    }
  }

  // blocks, parks
  for (let gx = -RANGE; gx < RANGE; gx++) {
    for (let gy = -RANGE; gy < RANGE; gy++) {
      const x0 = gx * STREET + 4, y0 = gy * STREET + 4, x1 = x0 + STREET - 8, y1 = y0 + STREET - 8;
      if (isRiver(x0 + 20, y0 + 20)) continue;
      ctx.fillStyle = isPark(gx, gy) ? pal.park : pal.block;
      ctx.beginPath();
      [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], i) => {
        const [sx, sy] = toScreen(x, y);
        if (i) ctx.lineTo(sx, sy);
        else ctx.moveTo(sx, sy);
      });
      ctx.closePath();
      ctx.fill();
      if (isPark(gx, gy)) {
        // trees
        for (let t = 0; t < 7; t++) {
          const [tx, ty] = toScreen(x0 + 6 + rnd() * (STREET - 20), y0 + 6 + rnd() * (STREET - 20));
          ctx.fillStyle = shade(pal.park.startsWith('#') ? pal.park : '#2F5128', 1.35);
          ctx.beginPath();
          ctx.arc(tx, ty - 2, 2.6 + rnd() * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // river
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = pal.water;
  ctx.lineWidth = 34;
  pathOf(ctx, [[20, 300], [60, 160], [150, 120], [320, 110]]);
  ctx.stroke();
  ctx.restore();

  // streets
  ctx.lineCap = 'round';
  for (const major of [false, true]) {
    for (let k = -RANGE; k <= RANGE; k++) {
      if ((k % MAJOR_EVERY === 0) !== major) continue;
      const lines: Pt[][] = [
        [[k * STREET, -RANGE * STREET], [k * STREET, RANGE * STREET]],
        [[-RANGE * STREET, k * STREET], [RANGE * STREET, k * STREET]]
      ];
      for (const l of lines) {
        if (major && pal.glow) {
          ctx.strokeStyle = pal.glow;
          ctx.lineWidth = 9;
          pathOf(ctx, l);
          ctx.stroke();
        }
        ctx.strokeStyle = major ? pal.major : pal.minor;
        ctx.lineWidth = major ? 3.2 : 1.6;
        pathOf(ctx, l);
        ctx.stroke();
      }
    }
  }

  // buildings (extruded prisms, painter's order back → front)
  const boxes: { pts: Pt[]; h: number; roof: string }[] = [];
  for (let gx = -RANGE; gx < RANGE; gx++) {
    for (let gy = -RANGE; gy < RANGE; gy++) {
      if (isPark(gx, gy)) continue;
      const bx = gx * STREET + 8, by = gy * STREET + 8;
      if (isRiver(bx + 16, by + 16)) continue;
      const n = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const w = 10 + rnd() * 12, d = 10 + rnd() * 12;
        const x = bx + rnd() * (STREET - 16 - w), y = by + rnd() * (STREET - 16 - d);
        const pts: Pt[] = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map(([px, py]) => toScreen(px, py));
        const tall = Math.abs(gx) + Math.abs(gy) < 3 ? 1.8 : 1;
        boxes.push({ pts, h: (5 + rnd() * 16) * tall * (pal.satellite ? 0 : 1), roof: pal.roofs[Math.floor(rnd() * pal.roofs.length)] });
      }
    }
  }
  boxes.sort((a, b) => Math.max(...a.pts.map((p) => p[1])) - Math.max(...b.pts.map((p) => p[1])));
  for (const b of boxes) {
    const top = b.pts.map(([x, y]) => [x, y - b.h] as Pt);
    if (b.h > 0) {
      for (let i = 0; i < 4; i++) {
        const a = b.pts[i], c = b.pts[(i + 1) % 4];
        ctx.fillStyle = shade(b.roof, pal.sideShade - (i % 2) * 0.12);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(c[0], c[1]);
        ctx.lineTo(c[0], c[1] - b.h);
        ctx.lineTo(a[0], a[1] - b.h);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + 2, y + 2) : ctx.moveTo(x + 2, y + 2)));
      ctx.fill();
    }
    ctx.fillStyle = b.roof;
    ctx.beginPath();
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    if (pal.studs && b.h > 0) {
      const [mx, my] = top.reduce((acc, p) => [acc[0] + p[0] / 4, acc[1] + p[1] / 4], [0, 0]);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(mx, my, 2.6, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Sky/horizon fade at the top for depth. */
function drawHorizon(ctx: CanvasRenderingContext2D, color: string) {
  const g = ctx.createLinearGradient(0, 0, 0, 46);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PREVIEW_W, 46);
}

function drawAvatarDot(ctx: CanvasRenderingContext2D, p: Pt) {
  const [x, y] = toScreen(p[0], p[1]);
  ctx.fillStyle = 'rgba(200,255,0,0.25)';
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#C8FF00';
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0B0C10';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTrail(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(200,255,0,0.28)';
  ctx.lineWidth = 9;
  pathOf(ctx, pts);
  ctx.stroke();
  ctx.strokeStyle = '#D9FF4D';
  ctx.lineWidth = 2.6;
  pathOf(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

/* ---------------------------------------------- fog ----------------------------------------------- */

const FOG_FILL: Record<Exclude<ResolvedFogStyle, 'none'>, { tex?: string; color: string; alpha: number; edge: string }> = {
  plain: { color: 'rgb(6,7,10)', alpha: 0.9, edge: 'rgb(6,7,10)' },
  classic: { tex: 'tex-topo', color: '#3E4038', alpha: 0.96, edge: '#4A4C42' },
  clouds: { tex: 'tex-clouds', color: '#E6E9EE', alpha: 0.97, edge: '#F1F3F6' },
  snow: { tex: 'tex-snow', color: '#EEF4FB', alpha: 0.98, edge: '#FFFFFF' },
  leaves: { tex: 'tex-leaves', color: '#8A4B1E', alpha: 0.98, edge: '#9C5420' }
};

function outlineBand(target: CanvasRenderingContext2D, pts: Pt[], outer: number, inner: number, color: string) {
  const [c, ctx] = makeCanvas();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = outer;
  pathOf(ctx, pts);
  ctx.stroke();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth = inner;
  pathOf(ctx, pts);
  ctx.stroke();
  target.drawImage(c, 0, 0);
}

function fogLayer(style: Exclude<ResolvedFogStyle, 'none'>, route: Pt[]): HTMLCanvasElement {
  const look = FOG_FILL[style];
  const [c, ctx] = makeCanvas();
  const tex = look.tex ? textureCanvas(look.tex) : null;
  const pat = tex ? ctx.createPattern(tex, 'repeat') : null;
  if (pat) {
    pat.setTransform(new DOMMatrix().scale(0.7));
    ctx.fillStyle = pat;
  } else ctx.fillStyle = look.color;
  ctx.globalAlpha = look.alpha;
  ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
  ctx.globalAlpha = 1;

  // staggered rings → soft organic edge (mirrors the 35/43/51 m buffers on the real map)
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, a] of [[58, 0.16], [50, 0.24], [42, 0.38], [34, 1]] as const) {
    ctx.strokeStyle = `rgba(0,0,0,${a})`;
    ctx.lineWidth = w;
    pathOf(ctx, route);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';

  const rnd = seededRandom(99);
  if (style === 'classic') {
    for (const [o, i, a] of [[66, 63, 0.7], [84, 81, 0.5], [104, 101, 0.35]] as const) outlineBand(ctx, route, o, i, `rgba(190,188,160,${a})`);
  }
  if (style === 'snow') {
    outlineBand(ctx, route, 46, 36, 'rgba(255,255,255,0.85)');
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (let i = 0; i < 70; i++) {
      ctx.beginPath();
      ctx.arc(rnd() * PREVIEW_W, rnd() * PREVIEW_H, 0.6 + rnd() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (style === 'clouds') outlineBand(ctx, route, 54, 40, 'rgba(255,255,255,0.55)');
  if (style === 'plain') outlineBand(ctx, route, 38, 34, "rgba(200,255,0,0.12)");
  if (style === 'leaves') {
    const leaves = ['leaf-0', 'leaf-1', 'leaf-2', 'leaf-3'].map(textureCanvas).filter((x): x is HTMLCanvasElement => x !== null);
    for (let i = 0; i < route.length - 1; i++) {
      const [ax, ay] = route[i], [bx, by] = route[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.floor(len / 16);
      for (let k = 0; k < steps; k++) {
        const t = (k + rnd()) / steps;
        const side = rnd() < 0.5 ? -1 : 1;
        const nx = -(by - ay) / len, ny = (bx - ax) / len;
        const off = 15 + rnd() * 6;
        const [sx, sy] = toScreen(ax + (bx - ax) * t + nx * off * side, ay + (by - ay) * t + ny * off * side);
        const img = leaves[Math.floor(rnd() * leaves.length)];
        if (!img) continue;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rnd() * Math.PI * 2);
        ctx.drawImage(img, -7, -7, 14, 14);
        ctx.restore();
      }
    }
  }
  return c;
}

function fogPreview(style: ResolvedFogStyle): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  drawCity(ctx, SCENES.standard);
  if (style !== 'none') {
    if (style === 'clouds') outlineBand(ctx, ROUTE, 36, 18, 'rgba(5,8,20,0.45)');
    if (style === 'leaves') outlineBand(ctx, ROUTE, 36, 22, 'rgba(40,18,6,0.4)');
    ctx.drawImage(fogLayer(style, ROUTE), 0, 0);
  }
  drawTrail(ctx, ROUTE.slice(0, 7));
  drawAvatarDot(ctx, ROUTE[6]);
  drawHorizon(ctx, style === 'snow' || style === 'clouds' ? 'rgba(230,236,245,0.5)' : 'rgba(11,12,16,0.65)');
  return c;
}

function dynamicPreview(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  const parts: ResolvedFogStyle[] = ['snow', 'leaves', 'clouds', 'plain'];
  const w = PREVIEW_W / parts.length;
  const skew = 22;
  const left = (i: number) => (i === 0 ? -PREVIEW_W : i * w);
  const right = (i: number) => (i === parts.length - 1 ? PREVIEW_W * 2 : (i + 1) * w);
  parts.forEach((p, i) => {
    const img = fogPreview(p);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left(i) + skew, 0);
    ctx.lineTo(right(i) + skew, 0);
    ctx.lineTo(right(i) - skew, PREVIEW_H);
    ctx.lineTo(left(i) - skew, PREVIEW_H);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  });
  ctx.strokeStyle = 'rgba(11,12,16,0.8)';
  ctx.lineWidth = 2;
  for (let i = 1; i < parts.length; i++) {
    ctx.beginPath();
    ctx.moveTo(i * w + skew, 0);
    ctx.lineTo(i * w - skew, PREVIEW_H);
    ctx.stroke();
  }
  return c;
}

/* ---------------------------------------------- heat ---------------------------------------------- */

const RAMPS: Record<'heat' | 'thermal', [number, [number, number, number, number]][]> = {
  heat: [
    [0, [0, 0, 0, 0]],
    [0.12, [40, 90, 0, 0.45]],
    [0.4, [140, 210, 0, 0.8]],
    [0.7, [200, 255, 0, 1]],
    [1, [244, 255, 209, 1]]
  ],
  thermal: [
    [0, [59, 7, 100, 0]],
    [0.1, [59, 7, 100, 0.85]],
    [0.38, [236, 72, 153, 1]],
    [0.68, [249, 115, 22, 1]],
    [1, [254, 240, 138, 1]]
  ]
};

function rampColor(ramp: (typeof RAMPS)['heat'], v: number): [number, number, number, number] {
  for (let i = 1; i < ramp.length; i++) {
    if (v <= ramp[i][0]) {
      const [t0, c0] = ramp[i - 1];
      const [t1, c1] = ramp[i];
      const k = (v - t0) / (t1 - t0);
      return [0, 1, 2, 3].map((j) => c0[j] + (c1[j] - c0[j]) * k) as [number, number, number, number];
    }
  }
  return ramp[ramp.length - 1][1];
}

function intensityCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(1.5px)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const route of [ROUTE, ROUTE_ALT, ROUTE_ALT2, ROUTE]) {
    for (const [w, a] of [[16, 0.035], [8, 0.07], [3, 0.13]] as const) {
      ctx.strokeStyle = `rgba(255,255,255,${a})`;
      ctx.lineWidth = w;
      pathOf(ctx, route);
      ctx.stroke();
    }
  }
  return c;
}

function heatPreview(mode: HeatMode): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  drawCity(ctx, SCENES.standard, 11);
  ctx.fillStyle = 'rgba(5,6,9,0.45)';
  ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
  if (mode === 'heat' || mode === 'thermal') {
    const inten = intensityCanvas();
    const ictx = inten.getContext('2d');
    if (ictx) {
      const src = ictx.getImageData(0, 0, PREVIEW_W, PREVIEW_H);
      const [oc, octx] = makeCanvas();
      const out = octx.createImageData(PREVIEW_W, PREVIEW_H);
      const ramp = RAMPS[mode];
      for (let i = 0; i < src.data.length; i += 4) {
        const v = Math.min(1, (src.data[i + 3] / 255) * 1.6);
        const [r, g, b, a] = rampColor(ramp, v);
        out.data[i] = r;
        out.data[i + 1] = g;
        out.data[i + 2] = b;
        out.data[i + 3] = a * 255;
      }
      octx.putImageData(out, 0, 0);
      ctx.drawImage(oc, 0, 0);
    }
  }
  if (mode === 'skyline') {
    // count visits per sample point → stacked neon columns
    const samples = new Map<string, { x: number; y: number; n: number }>();
    for (const route of [ROUTE, ROUTE_ALT, ROUTE_ALT2, ROUTE]) {
      for (let i = 0; i < route.length - 1; i++) {
        const [ax, ay] = route[i], [bx, by] = route[i + 1];
        const steps = Math.round(Math.hypot(bx - ax, by - ay) / 15);
        for (let k = 0; k <= steps; k++) {
          const x = Math.round((ax + ((bx - ax) * k) / steps) / 15) * 15;
          const y = Math.round((ay + ((by - ay) * k) / steps) / 15) * 15;
          const key = `${x},${y}`;
          const s = samples.get(key) ?? { x, y, n: 0 };
          s.n++;
          samples.set(key, s);
        }
      }
    }
    const cols = [...samples.values()].map((s) => ({ ...s, p: toScreen(s.x, s.y) })).sort((a, b) => a.p[1] - b.p[1]);
    for (const col of cols) {
      const h = 6 + col.n * 9;
      const [x, y] = col.p;
      const w = 5;
      const top = col.n >= 4 ? '#F4FFD1' : col.n >= 3 ? '#C8FF00' : col.n >= 2 ? '#84CC16' : '#4D7C0F';
      ctx.fillStyle = shade(col.n >= 3 ? '#9FCC00' : '#3F6A0C', 1);
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.lineTo(x, y + w * 0.6);
      ctx.lineTo(x, y + w * 0.6 - h);
      ctx.lineTo(x - w, y - h);
      ctx.fill();
      ctx.fillStyle = shade(col.n >= 3 ? '#C8FF00' : '#5E8F16', 0.8);
      ctx.beginPath();
      ctx.moveTo(x + w, y);
      ctx.lineTo(x, y + w * 0.6);
      ctx.lineTo(x, y + w * 0.6 - h);
      ctx.lineTo(x + w, y - h);
      ctx.fill();
      ctx.fillStyle = top;
      ctx.beginPath();
      ctx.moveTo(x - w, y - h);
      ctx.lineTo(x, y - h - w * 0.6);
      ctx.lineTo(x + w, y - h);
      ctx.lineTo(x, y - h + w * 0.6);
      ctx.fill();
    }
  }
  drawHorizon(ctx, 'rgba(11,12,16,0.7)');
  return c;
}

/* --------------------------------------------- public --------------------------------------------- */

function mapPreview(id: MapStyleId): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  const pal = SCENES[id];
  drawCity(ctx, pal, 3);
  const sky: Record<MapStyleId, string> = {
    standard: 'rgba(11,12,16,0.75)',
    satellite: 'rgba(11,12,16,0.5)',
    day: 'rgba(191,227,255,0.7)',
    palm: 'rgba(255,122,162,0.55)',
    toy: 'rgba(143,211,255,0.7)'
  };
  drawHorizon(ctx, sky[id]);
  return c;
}

const cache = new Map<string, string>();

export type PreviewKey = `map:${MapStyleId}` | `fog:${ResolvedFogStyle | 'dynamic'}` | `heat:${HeatMode}`;

export function getPreview(key: PreviewKey): string {
  const hit = cache.get(key);
  if (hit) return hit;
  const [kind, id] = key.split(':') as ['map' | 'fog' | 'heat', string];
  let canvas: HTMLCanvasElement;
  if (kind === 'map') canvas = mapPreview(id as MapStyleId);
  else if (kind === 'fog') canvas = id === 'dynamic' ? dynamicPreview() : fogPreview(id as ResolvedFogStyle);
  else canvas = heatPreview(id as HeatMode);
  const url = canvas.toDataURL('image/png');
  cache.set(key, url);
  return url;
}
