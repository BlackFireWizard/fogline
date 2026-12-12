import { motion } from 'framer-motion';
import { Flag, Footprints, Medal, Play, Square, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { controller } from '../../services/sessionController';
import { useAppStore } from '../../store/useAppStore';
import type { TabId } from '../../types';

function NavItem({ id, icon, label }: { id: TabId; icon: ReactNode; label: string }) {
  const tab = useAppStore((s) => s.tab);
  const setTab = useAppStore((s) => s.setTab);
  const active = tab === id;
  return (
    <button
      onClick={() => setTab(active ? 'map' : id)}
      className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2"
      aria-label={label}
      aria-current={active ? 'page' : undefined}
    >
      {active && <motion.span layoutId="nav-pill" className="absolute inset-x-2 inset-y-1 rounded-2xl bg-white/10" transition={{ type: 'spring', damping: 26, stiffness: 380 }} />}
      <span className={`relative ${active ? 'text-neon' : 'text-white/60'}`}>{icon}</span>
      <span className={`relative text-[9px] font-bold uppercase tracking-wider ${active ? 'text-white' : 'text-white/40'}`}>{label}</span>
    </button>
  );
}

export default function BottomNav() {
  const recording = useAppStore((s) => s.session.active);
  const setTab = useAppStore((s) => s.setTab);
  const replay = useAppStore((s) => s.replay);

  const onCenter = () => {
    if (recording) void controller.stopSession();
    else {
      setTab('map');
      controller.startSession();
    }
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[45] px-3 pb-[max(env(safe-area-inset-bottom),12px)]">
      <nav className="glass pointer-events-auto relative mx-auto flex h-[70px] max-w-[420px] items-center rounded-[28px] px-1 shadow-card">
        <NavItem id="activities" icon={<Footprints size={22} />} label="Aktivität" />
        <NavItem id="territory" icon={<Flag size={22} />} label="Gebiete" />
        <div className="flex w-[84px] justify-center">
          <motion.button
            whileTap={{ scale: 0.9 }}
            disabled={Boolean(replay)}
            onClick={onCenter}
            className={`-mt-9 grid h-[74px] w-[74px] place-items-center rounded-full border-4 border-ink ${recording ? 'bg-streak shadow-[0_0_28px_rgba(255,107,0,0.6)]' : 'bg-neon shadow-neon'}`}
            aria-label={recording ? 'Aufzeichnung stoppen' : 'Aufzeichnung starten'}
          >
            {recording ? (
              <span className="flex flex-col items-center text-white">
                <Square size={22} fill="white" />
                <span className="headline mt-0.5 text-[11px]">Stop</span>
              </span>
            ) : (
              <span className="flex flex-col items-center text-ink">
                <Play size={24} fill="#0B0C10" className="translate-x-[1px]" />
                <span className="headline mt-0.5 text-[11px]">Start</span>
              </span>
            )}
          </motion.button>
        </div>
        <NavItem id="friends" icon={<Users size={22} />} label="Freunde" />
        <NavItem id="profile" icon={<Medal size={22} />} label="Abzeichen" />
      </nav>
    </div>
  );
}
