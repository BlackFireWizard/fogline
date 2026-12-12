import { motion } from 'framer-motion';
import { Crosshair, Layers, Target } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export default function MapControls() {
  const setSheet = useAppStore((s) => s.setSheet);
  const sheet = useAppStore((s) => s.sheet);
  const follow = useAppStore((s) => s.follow);
  const setFollow = useAppStore((s) => s.setFollow);
  const mystery = useAppStore((s) => s.mystery);

  return (
    <div className="pointer-events-none absolute bottom-[112px] right-4 z-20 flex flex-col items-end gap-3">
      <motion.button
        whileTap={{ scale: 0.92 }}
        onClick={() => setSheet('mystery')}
        className={`glass pointer-events-auto grid h-12 w-12 place-items-center rounded-full shadow-card ${mystery ? 'ring-2 ring-neon' : ''}`}
        aria-label="Mystery Drop"
      >
        <Target size={21} className={mystery ? 'text-neon' : 'text-white/85'} />
      </motion.button>
      <motion.button
        whileTap={{ scale: 0.92 }}
        onClick={() => setFollow(true)}
        className="glass pointer-events-auto grid h-12 w-12 place-items-center rounded-full shadow-card"
        aria-label="Auf meine Position zentrieren"
      >
        <Crosshair size={21} className={follow ? 'text-neon' : 'text-white/85'} />
      </motion.button>
      <motion.button
        whileTap={{ scale: 0.92 }}
        onClick={() => setSheet(sheet === 'layers' ? null : 'layers')}
        className={`pointer-events-auto grid h-14 w-14 place-items-center rounded-full shadow-card ${sheet === 'layers' ? 'bg-neon text-ink' : 'glass text-white'}`}
        aria-label="Karten-Ebenen & Filter"
      >
        <Layers size={24} />
      </motion.button>
    </div>
  );
}
