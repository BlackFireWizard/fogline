import { motion } from 'framer-motion';
import { Flag, Footprints, Map as MapIcon, Medal, Play, Square, Users } from 'lucide-react';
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
      className="relative flex h-full flex-1 flex-col items-center justify-center gap-1"
      aria-label={label}
      aria-current={active ? 'page' : undefined}
    >
      <span className={`relative transition-colors ${active ? 'text-neon' : 'text-white/55'}`}>{icon}</span>
      <span className={`relative text-[10px] font-bold tracking-wide transition-colors ${active ? 'text-white' : 'text-white/45'}`}>{label}</span>
      {active && <motion.span layoutId="nav-dot" className="absolute bottom-1.5 h-1 w-1 rounded-full bg-neon" transition={{ type: 'spring', damping: 26, stiffness: 380 }} />}
    </button>
  );
}

export default function BottomNav() {
  const recording = useAppStore((s) => s.session.active);
  const tab = useAppStore((s) => s.tab);
  const setTab = useAppStore((s) => s.setTab);
  const replay = useAppStore((s) => s.replay);
  const onTab = tab !== 'map';

  // Center button: STOP while recording · KARTE when a tab is open · otherwise START
  const mode: 'stop' | 'map' | 'start' = recording ? 'stop' : onTab ? 'map' : 'start';

  const onCenter = () => {
    if (mode === 'stop') {
      if (onTab) setTab('map');
      void controller.stopSession();
    } else if (mode === 'map') setTab('map');
    else controller.startSession();
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[45] px-3 pb-[max(env(safe-area-inset-bottom),10px)]">
      <nav className="glass pointer-events-auto relative mx-auto flex h-[64px] max-w-[420px] items-stretch rounded-[26px] px-1 shadow-card">
        <NavItem id="activities" icon={<Footprints size={21} />} label="Aktivität" />
        <NavItem id="territory" icon={<Flag size={21} />} label="Gebiete" />
        <div className="flex w-[78px] shrink-0 justify-center">
          <motion.button
            whileTap={{ scale: 0.9 }}
            disabled={Boolean(replay)}
            onClick={onCenter}
            className={`-mt-6 grid h-[68px] w-[68px] place-items-center rounded-full ring-4 ring-ink transition-colors ${
              mode === 'stop' ? 'bg-streak shadow-[0_0_26px_rgba(255,107,0,0.55)]' : mode === 'map' ? 'bg-white' : 'bg-neon shadow-neon'
            }`}
            aria-label={mode === 'stop' ? 'Aufzeichnung stoppen' : mode === 'map' ? 'Zur Karte' : 'Aufzeichnung starten'}
          >
            <span className={`flex flex-col items-center ${mode === 'stop' ? 'text-white' : 'text-ink'}`}>
              {mode === 'stop' ? <Square size={20} fill="white" /> : mode === 'map' ? <MapIcon size={22} strokeWidth={2.4} /> : <Play size={22} fill="#0B0C10" className="translate-x-[1px]" />}
              <span className="headline mt-0.5 text-[10px] leading-none">{mode === 'stop' ? 'Stop' : mode === 'map' ? 'Karte' : 'Start'}</span>
            </span>
          </motion.button>
        </div>
        <NavItem id="friends" icon={<Users size={21} />} label="Freunde" />
        <NavItem id="profile" icon={<Medal size={21} />} label="Abzeichen" />
      </nav>
    </div>
  );
}
