import { motion } from 'framer-motion';
import { Compass, Crosshair, Layers, Target } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { getMap } from './mapRef';

export default function MapControls() {
  const setSheet = useAppStore((s) => s.setSheet);
  const sheet = useAppStore((s) => s.sheet);
  const follow = useAppStore((s) => s.follow);
  const setFollow = useAppStore((s) => s.setFollow);
  const mystery = useAppStore((s) => s.mystery);
  const bearing = useAppStore((s) => s.mapBearing);
  const simOpen = useAppStore((s) => s.simulator.open);
  const tab = useAppStore((s) => s.tab);
  const offset = simOpen && tab === 'map' ? 246 : 78;

  const btn = 'grid h-11 w-11 place-items-center transition active:scale-90';

  return (
    <div
      className="pointer-events-none absolute right-3 z-20 flex flex-col items-end gap-2.5 transition-[bottom] duration-300"
      style={{ bottom: `calc(max(env(safe-area-inset-bottom), 10px) + ${offset}px)` }}
    >
      <div className="glass pointer-events-auto flex flex-col overflow-hidden rounded-[22px] shadow-card">
        <button
          onClick={() => getMap()?.easeTo({ bearing: 0, pitch: 52, duration: 600 })}
          className={btn}
          aria-label="Karte nach Norden ausrichten"
        >
          <Compass size={20} className="text-white/85" style={{ transform: `rotate(${-bearing - 45}deg)` }} />
        </button>
        <div className="mx-2.5 h-px bg-white/10" />
        <button onClick={() => setSheet('mystery')} className={btn} aria-label="Mystery Drop">
          <Target size={20} className={mystery ? 'text-neon' : 'text-white/85'} />
        </button>
        <div className="mx-2.5 h-px bg-white/10" />
        <button onClick={() => setFollow(true)} className={btn} aria-label="Auf meine Position zentrieren">
          <Crosshair size={20} className={follow ? 'text-neon' : 'text-white/85'} />
        </button>
      </div>
      <motion.button
        whileTap={{ scale: 0.92 }}
        onClick={() => setSheet(sheet === 'layers' ? null : 'layers')}
        className={`pointer-events-auto grid h-[52px] w-[52px] place-items-center rounded-full shadow-card ${sheet === 'layers' ? 'bg-neon text-ink' : 'glass text-white'}`}
        aria-label="Karten-Ebenen & Filter"
      >
        <Layers size={22} />
      </motion.button>
    </div>
  );
}
