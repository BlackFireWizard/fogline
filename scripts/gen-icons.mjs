// Rasterizes the FOGLINE app icon (neon route through fog) into PNGs without external deps.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
const encodePNG = (w, h, rgba) => {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const distSeg = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};
// Route polyline in unit space (0..1)
const route = [[0.2, 0.78], [0.36, 0.62], [0.33, 0.45], [0.52, 0.36], [0.66, 0.46], [0.8, 0.24]];

function render(size, { maskable = false, rounded = true } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const pad = maskable ? 0.12 : 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      // rounded square mask
      const r = rounded && !maskable ? 0.22 : 0;
      const qx = Math.abs(u - 0.5) - (0.5 - r), qy = Math.abs(v - 0.5) - (0.5 - r);
      const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      const alpha = rounded && !maskable ? 1 - smooth(-0.004, 0.004, sd) : 1;
      // content coords (shrink for maskable safe zone)
      const cu = (u - pad) / (1 - 2 * pad), cv = (v - pad) / (1 - 2 * pad);
      // background: deep ink with fog vignette
      const fog = 0.5 + 0.5 * Math.sin(cu * 9.1 + Math.cos(cv * 7.3) * 1.7) * Math.cos(cv * 6.2 - cu * 2.1);
      let R = 11 + fog * 18, G = 12 + fog * 20, B = 16 + fog * 26;
      let d = Infinity;
      for (let i = 0; i < route.length - 1; i++) {
        d = Math.min(d, distSeg(cu, cv, route[i][0], route[i][1], route[i + 1][0], route[i + 1][1]));
      }
      // revealed corridor (dark clear) + glow + core
      const clear = 1 - smooth(0.07, 0.11, d);
      R = R * (1 - clear) + 6 * clear; G = G * (1 - clear) + 7 * clear; B = B * (1 - clear) + 10 * clear;
      const glow = Math.exp(-Math.pow(d / 0.05, 2)) * 0.8;
      const core = 1 - smooth(0.022, 0.03, d);
      R = R + (200 - R) * Math.max(glow * 0.6, core);
      G = G + (255 - G) * Math.max(glow * 0.6, core);
      B = B + (0 - B) * Math.max(glow * 0.6, core);
      // end dot
      const end = route[route.length - 1];
      const de = Math.hypot(cu - end[0], cv - end[1]);
      const dot = 1 - smooth(0.055, 0.065, de);
      const ring = 1 - smooth(0.006, 0.012, Math.abs(de - 0.085));
      R = R + (255 - R) * dot * 0 + (200 - R) * ring; G = G + (255 - G) * ring; B = B * (1 - ring);
      if (dot > 0) { R = R * (1 - dot) + 200 * dot; G = G * (1 - dot) + 255 * dot; B = B * (1 - dot); }
      const i = (y * size + x) * 4;
      buf[i] = clamp(Math.round(R), 0, 255);
      buf[i + 1] = clamp(Math.round(G), 0, 255);
      buf[i + 2] = clamp(Math.round(B), 0, 255);
      buf[i + 3] = Math.round(alpha * 255);
    }
  }
  return encodePNG(size, size, buf);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', render(192));
writeFileSync('public/icons/icon-512.png', render(512));
writeFileSync('public/icons/icon-maskable-512.png', render(512, { maskable: true }));
writeFileSync('public/icons/apple-touch-icon.png', render(180, { rounded: false }));
writeFileSync(
  'public/icons/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0B0C10"/><polyline points="13,50 23,40 21,29 33,23 42,29 51,15" fill="none" stroke="#C8FF00" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="51" cy="15" r="4.5" fill="#C8FF00"/></svg>`
);
console.log('Icons generated.');
