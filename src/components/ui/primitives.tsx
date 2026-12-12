import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { TIER_STYLE } from '../../lib/gamification';
import type { AvatarKind, Tier } from '../../types';
import { avatarSvg } from './avatarArt';

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  tall = false
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  tall?: boolean;
}) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="backdrop"
            className="absolute inset-0 z-40 bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            key="sheet"
            role="dialog"
            aria-label={title}
            className={`glass absolute inset-x-0 bottom-0 z-50 flex flex-col rounded-t-[28px] pb-[max(env(safe-area-inset-bottom),16px)] ${tall ? 'max-h-[88%]' : 'max-h-[75%]'}`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) onClose();
            }}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-white/20" />
            <div className="flex items-start justify-between px-5 pb-3 pt-3">
              <div>
                <h2 className="headline text-2xl text-white">{title}</h2>
                {subtitle && <p className="mt-0.5 text-sm text-white/55">{subtitle}</p>}
              </div>
              <button onClick={onClose} aria-label="Schließen" className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white/80">
                <X size={18} />
              </button>
            </div>
            <div className="no-scrollbar overflow-y-auto px-5 pb-4">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-neon' : 'bg-white/15'}`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className={`absolute top-1 h-5 w-5 rounded-full shadow ${on ? 'right-1 bg-ink' : 'left-1 bg-white'}`}
      />
    </button>
  );
}

export function CheckRow({ label, on, onClick, icon }: { label: string; on: boolean; onClick: () => void; icon?: ReactNode }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-white/5">
      {icon && <span className="text-white/70">{icon}</span>}
      <span className="flex-1 text-[15px] font-semibold text-white">{label}</span>
      <span className={`grid h-6 w-6 place-items-center rounded-full border ${on ? 'border-neon bg-neon text-ink' : 'border-white/20 text-transparent'}`}>
        <Check size={15} strokeWidth={3.5} />
      </span>
    </button>
  );
}

export function AvatarImg({ kind, size = 48, ring = false, id = 'img' }: { kind: AvatarKind; size?: number; ring?: boolean; id?: string }) {
  return (
    <div
      className={`overflow-hidden rounded-full ${ring ? 'p-[3px]' : ''}`}
      style={{
        width: size,
        height: size,
        background: ring ? 'conic-gradient(from 0deg, #C8FF00, #E8FF8A, #C8FF00)' : undefined,
        boxShadow: ring ? '0 0 18px rgba(200,255,0,0.5)' : undefined
      }}
    >
      <div className="h-full w-full overflow-hidden rounded-full border-2 border-ink" dangerouslySetInnerHTML={{ __html: avatarSvg(kind, id) }} />
    </div>
  );
}

export function Medal({ tier, size = 64, icon }: { tier: Tier; size?: number; icon?: ReactNode }) {
  const s = TIER_STYLE[tier];
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: `radial-gradient(circle at 32% 28%, ${s.from}, ${s.to} 78%)`,
          boxShadow: tier ? `0 6px 18px rgba(0,0,0,0.55), inset 0 -4px 10px rgba(0,0,0,0.35), 0 0 0 2px ${s.ring}` : `0 0 0 1px ${s.ring}`
        }}
      />
      <div className="absolute inset-[14%] rounded-full border border-white/25" />
      <div
        className="absolute inset-0 grid place-items-center"
        style={{ color: tier === 4 ? '#C8FF00' : tier ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.25)' }}
      >
        {icon}
      </div>
      {tier > 0 && <div className="pointer-events-none absolute left-[18%] top-[10%] h-[26%] w-[40%] -rotate-12 rounded-full bg-white/35 blur-[2px]" />}
    </div>
  );
}

export function ProgressBar({ pct, color = '#C8FF00', height = 8 }: { pct: number; color?: string; height?: number }) {
  return (
    <div className="w-full overflow-hidden rounded-full bg-white/10" style={{ height }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: color, boxShadow: `0 0 12px ${color}66` }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
      />
    </div>
  );
}

export function StatBlock({ label, value, unit, big = false }: { label: string; value: string; unit?: string; big?: boolean }) {
  return (
    <div>
      <div className="label-xs">{label}</div>
      <div className={`headline ${big ? 'text-3xl' : 'text-xl'} leading-tight text-white`}>
        {value}
        {unit && <span className="ml-1 text-[0.55em] font-bold not-italic text-white/50">{unit}</span>}
      </div>
    </div>
  );
}

export function RoutePreview({ coords, className = '' }: { coords: [number, number][]; className?: string }) {
  if (coords.length < 2) return <div className={`rounded-xl bg-white/5 ${className}`} />;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const lat0 = coords[0][1];
  const k = Math.cos((lat0 * Math.PI) / 180);
  const pts = coords.map(([x, y]) => [x * k, y] as [number, number]);
  for (const [x, y] of pts) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const span = Math.max(maxX - minX, maxY - minY) || 1e-6;
  const pad = 8;
  const size = 100 - pad * 2;
  const ox = (size - ((maxX - minX) / span) * size) / 2;
  const oy = (size - ((maxY - minY) / span) * size) / 2;
  const d = pts
    .map(([x, y], i) => `${i ? 'L' : 'M'}${(pad + ox + ((x - minX) / span) * size).toFixed(1)},${(pad + oy + size - ((y - minY) / span) * size).toFixed(1)}`)
    .join(' ');
  return (
    <svg viewBox="0 0 100 100" className={`rounded-xl bg-[#0E1016] ${className}`}>
      <defs>
        <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0 L0 0 0 10" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.6" />
        </pattern>
      </defs>
      <rect width="100" height="100" fill="url(#grid)" />
      <path d={d} fill="none" stroke="#C8FF00" strokeOpacity="0.25" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#C8FF00" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
