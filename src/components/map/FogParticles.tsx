import { useEffect, useRef } from 'react';
import { useAppStore } from '../../store/useAppStore';

/** Screen-space particle overlay: drifting snowflakes (Schneefall) or wind-blown leaves (Herbstlaub). */
export default function FogParticles() {
  const ref = useRef<HTMLCanvasElement>(null);
  const fogStyle = useAppStore((s) => s.settings.fogStyle);
  const resolved = useAppStore((s) => s.resolvedFog);
  const effective = fogStyle === 'dynamic' ? resolved : fogStyle;
  const active = effective === 'snow' || effective === 'leaves';

  useEffect(() => {
    if (!active) return;
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSnow = effective === 'snow';
    const count = reduce ? 0 : isSnow ? 70 : 16;
    const colors = ['#E8A317', '#C8641E', '#A8321C', '#8A5A2B'];
    let w = 0;
    let h = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const parts = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: isSnow ? 0.8 + Math.random() * 2.2 : 4 + Math.random() * 4,
      vy: isSnow ? 14 + Math.random() * 26 : 18 + Math.random() * 22,
      vx: isSnow ? -6 + Math.random() * 12 : 20 + Math.random() * 30,
      ph: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      c: colors[Math.floor(Math.random() * colors.length)]
    }));
    let last = performance.now();
    let raf = 0;
    const draw = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.ph += dt * 1.6;
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(p.ph) * (isSnow ? 10 : 30)) * dt;
        p.rot += dt * (isSnow ? 0 : 2.2);
        if (p.y > h + 10) {
          p.y = -10;
          p.x = Math.random() * w;
        }
        if (p.x > w + 20) p.x = -20;
        if (p.x < -20) p.x = w + 20;
        if (isSnow) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.ph)));
          ctx.fillStyle = p.c;
          ctx.beginPath();
          ctx.moveTo(0, -p.r);
          ctx.quadraticCurveTo(p.r, 0, 0, p.r);
          ctx.quadraticCurveTo(-p.r, 0, 0, -p.r);
          ctx.fill();
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [active, effective]);

  if (!active) return null;
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full opacity-80" />;
}
