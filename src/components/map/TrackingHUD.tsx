import { AnimatePresence, motion } from 'framer-motion';
import { Navigation2, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatArea, formatDistance, formatDuration, formatPace, paceUnit, formatDistanceStr } from '../../lib/format';
import { bearingTo, haversine } from '../../lib/geo';
import { useAppStore } from '../../store/useAppStore';

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export function MysteryArrow({ compact = false }: { compact?: boolean }) {
  const mystery = useAppStore((s) => s.mystery);
  const pos = useAppStore((s) => s.position);
  const bearing = useAppStore((s) => s.mapBearing);
  const units = useAppStore((s) => s.settings.units);
  if (!mystery || !pos) return null;
  const dist = haversine(pos, mystery);
  const rot = bearingTo(pos, mystery) - bearing;
  return (
    <div className={`flex items-center gap-2 ${compact ? '' : 'glass rounded-full py-1.5 pl-1.5 pr-3.5 shadow-card'}`}>
      <div className="grid h-8 w-8 place-items-center rounded-full bg-neon/15">
        <Navigation2 size={18} className="text-neon" style={{ transform: `rotate(${rot}deg)`, transition: 'transform 0.25s linear' }} fill="#C8FF00" />
      </div>
      <div className="leading-tight">
        <div className="label-xs !text-neon/80">Mystery Drop</div>
        <div className="headline text-sm text-white">{formatDistanceStr(dist, units, 2)}</div>
      </div>
    </div>
  );
}

export default function TrackingHUD() {
  const session = useAppStore((s) => s.session);
  const units = useAppStore((s) => s.settings.units);
  const now = useNow(session.active);
  const duration = session.active ? (now - session.startedAt) / 1000 : 0;
  const dist = formatDistance(session.distanceM, units, 2);
  const multColor = session.multiplier >= 3 ? '#FEF08A' : session.multiplier >= 2 ? '#C8FF00' : session.multiplier > 1 ? '#A3E635' : 'rgba(255,255,255,0.35)';

  return (
    <AnimatePresence>
      {session.active && (
        <motion.div
          initial={{ y: -120, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -120, opacity: 0 }}
          transition={{ type: 'spring', damping: 24, stiffness: 260 }}
          className="pointer-events-none absolute inset-x-3 top-[max(env(safe-area-inset-top),12px)] z-30"
        >
          <div className="glass pointer-events-auto rounded-[26px] p-4 shadow-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
                </span>
                <span className="label-xs !text-white/70">Live-Aufzeichnung</span>
              </div>
              <motion.div
                key={session.multiplier}
                initial={{ scale: 1.4 }}
                animate={{ scale: 1 }}
                className="flex items-center gap-1 rounded-full px-2.5 py-1"
                style={{ background: session.multiplier > 1 ? 'rgba(200,255,0,0.14)' : 'rgba(255,255,255,0.06)', boxShadow: session.multiplier > 1 ? `0 0 16px ${multColor}55` : undefined }}
              >
                <Zap size={13} style={{ color: multColor }} fill={session.multiplier > 1 ? multColor : 'none'} />
                <span className="headline text-sm" style={{ color: multColor }}>
                  {session.multiplier.toFixed(1).replace('.', ',')}x XP
                </span>
              </motion.div>
            </div>
            <div className="mt-2 flex items-end justify-between">
              <div>
                <div className="headline text-[44px] leading-none text-white">
                  {dist.value}
                  <span className="ml-1 text-lg not-italic text-white/50">{dist.unit}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="label-xs">Neuland</div>
                <div className="headline text-base text-neon">{session.multiplier > 1 ? 'AKTIV' : '—'}</div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 border-t border-white/10 pt-3">
              <div>
                <div className="label-xs">Dauer</div>
                <div className="headline text-base text-white">{formatDuration(duration)}</div>
              </div>
              <div>
                <div className="label-xs">Pace</div>
                <div className="headline text-base text-white">
                  {formatPace(session.distanceM, duration, units)}
                  <span className="text-[10px] not-italic text-white/40">{paceUnit(units)}</span>
                </div>
              </div>
              <div>
                <div className="label-xs">Fläche</div>
                <div className="headline text-base text-white">{formatArea(session.newAreaM2, units)}</div>
              </div>
              <div>
                <div className="label-xs">XP</div>
                <div className="headline text-base text-neon">+{Math.round(session.xp)}</div>
              </div>
            </div>
            <MysteryInline />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function MysteryInline() {
  const mystery = useAppStore((s) => s.mystery);
  if (!mystery) return null;
  return (
    <div className="mt-3 border-t border-white/10 pt-3">
      <MysteryArrow compact />
    </div>
  );
}
