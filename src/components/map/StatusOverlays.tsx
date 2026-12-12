import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, PlayCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { MysteryArrow } from './TrackingHUD';

export function ReplayBanner() {
  const replay = useAppStore((s) => s.replay);
  return (
    <AnimatePresence>
      {replay && (
        <motion.div
          initial={{ y: -80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -80, opacity: 0 }}
          className="glass absolute inset-x-4 top-[max(env(safe-area-inset-top),14px)] z-30 rounded-2xl p-3.5 shadow-card"
        >
          <div className="flex items-center gap-2">
            <PlayCircle size={18} className="text-neon" />
            <span className="label-xs !text-neon">Wiedergabe</span>
            <span className="truncate text-sm font-bold text-white">{replay.name}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-neon" style={{ width: `${Math.round(replay.progress * 100)}%` }} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function BusyOverlay() {
  const busy = useAppStore((s) => s.engineBusy);
  return (
    <AnimatePresence>
      {busy && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[55] grid place-items-center bg-ink/70 backdrop-blur-sm">
          <div className="glass flex items-center gap-3 rounded-full px-5 py-3">
            <Loader2 size={18} className="animate-spin text-neon" />
            <span className="text-sm font-semibold text-white">{busy}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function MysteryPill() {
  const mystery = useAppStore((s) => s.mystery);
  const recording = useAppStore((s) => s.session.active);
  const replay = useAppStore((s) => s.replay);
  if (!mystery || recording || replay) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[max(env(safe-area-inset-top),14px)] z-20 flex justify-center">
      <div className="pointer-events-auto mt-14">
        <MysteryArrow />
      </div>
    </div>
  );
}
