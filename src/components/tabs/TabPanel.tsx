import { motion, useDragControls } from 'framer-motion';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAppStore } from '../../store/useAppStore';

/** Tabs open as a tall sheet over the map: tap the map strip, swipe down or tap ✕ to return. */
export default function TabPanel({ title, kicker, children, action }: { title: string; kicker?: string; children: ReactNode; action?: ReactNode }) {
  const setTab = useAppStore((s) => s.setTab);
  const drag = useDragControls();
  const close = () => setTab('map');
  return (
    <>
      <motion.div
        className="absolute inset-0 z-[34] bg-black/45"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={close}
        aria-hidden
      />
      <motion.section
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 32, stiffness: 320 }}
        drag="y"
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 120 || info.velocity.y > 700) close();
        }}
        className="absolute inset-x-0 bottom-0 top-[calc(max(env(safe-area-inset-top),12px)+52px)] z-[35] flex flex-col rounded-t-[30px] border-t border-white/10 bg-[#0D0E13] shadow-[0_-20px_60px_rgba(0,0,0,0.6)]"
      >
        <header className="touch-none select-none px-5 pb-3 pt-2.5" onPointerDown={(e) => drag.start(e)}>
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20" />
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              {kicker && <div className="label-xs !text-neon">{kicker}</div>}
              <h1 className="headline truncate text-[30px] leading-none text-white">{title}</h1>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {action}
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={close}
                className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition active:scale-90"
                aria-label="Schließen und zur Karte"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        </header>
        <div className="no-scrollbar flex-1 overflow-y-auto overscroll-contain px-5 pb-32">{children}</div>
      </motion.section>
    </>
  );
}
