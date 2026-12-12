import { motion } from 'framer-motion';
import { Map as MapIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAppStore } from '../../store/useAppStore';

export default function TabPanel({ title, kicker, children, action }: { title: string; kicker?: string; children: ReactNode; action?: ReactNode }) {
  const setTab = useAppStore((s) => s.setTab);
  return (
    <motion.section
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 40, opacity: 0 }}
      transition={{ type: 'spring', damping: 30, stiffness: 300 }}
      className="absolute inset-0 z-[35] flex flex-col bg-ink/[0.97] backdrop-blur-xl"
    >
      <header className="flex items-end justify-between px-5 pb-3 pt-[max(env(safe-area-inset-top),18px)]">
        <div>
          {kicker && <div className="label-xs !text-neon">{kicker}</div>}
          <h1 className="headline text-[34px] leading-none text-white">{title}</h1>
        </div>
        <div className="flex items-center gap-2">
          {action}
          <button onClick={() => setTab('map')} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="Zur Karte">
            <MapIcon size={18} />
          </button>
        </div>
      </header>
      <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-32">{children}</div>
    </motion.section>
  );
}
