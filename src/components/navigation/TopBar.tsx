import { motion } from 'framer-motion';
import { Flame, Gamepad2 } from 'lucide-react';
import { levelFromXp } from '../../lib/gamification';
import { computeStreak } from '../../lib/time';
import { useAppStore } from '../../store/useAppStore';
import { AvatarImg } from '../ui/primitives';

export default function TopBar() {
  const streakDays = useAppStore((s) => s.streak.days);
  const xp = useAppStore((s) => s.progress.xp);
  const profile = useAppStore((s) => s.profile);
  const setSheet = useAppStore((s) => s.setSheet);
  const simOpen = useAppStore((s) => s.simulator.open);
  const source = useAppStore((s) => s.simulator.source);
  const patchSim = useAppStore((s) => s.patchSimulator);
  const setTab = useAppStore((s) => s.setTab);
  const recording = useAppStore((s) => s.session.active);
  const streak = computeStreak(streakDays, Date.now());
  const lvl = levelFromXp(xp);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between px-4 pt-[max(env(safe-area-inset-top),14px)]">
      <div className="pointer-events-auto flex flex-col gap-2">
        <motion.button
          whileTap={{ scale: 0.94 }}
          onClick={() => setSheet('streak')}
          className="glass flex items-center gap-1.5 rounded-full py-1.5 pl-2 pr-3.5 shadow-card"
          aria-label={`Tages-Serie: ${streak} Tage`}
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-streak/20">
            <Flame size={17} className="text-streak" fill="#FF6B00" />
          </span>
          <span className="headline text-lg text-white">{streak}</span>
        </motion.button>
        {!recording && (
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => patchSim({ open: !simOpen })}
            className={`flex items-center gap-1.5 rounded-full py-1.5 pl-2 pr-3 shadow-card ${simOpen ? 'bg-neon text-ink' : 'glass text-white'}`}
            aria-label="GPS / Walk-Simulator"
          >
            <Gamepad2 size={17} className={simOpen ? 'text-ink' : source === 'sim' ? 'text-neon' : 'text-white/70'} />
            <span className="text-[11px] font-bold">{source === 'sim' ? 'Simulator' : 'GPS'}</span>
          </motion.button>
        )}
      </div>
      {!recording && (
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => setTab('profile')}
          className="glass pointer-events-auto flex items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-3.5 shadow-card"
          aria-label="Profil öffnen"
        >
          <AvatarImg kind={profile?.avatar ?? 'mia'} size={34} id="topbar" />
          <div className="text-left">
            <div className="headline text-[13px] leading-none text-white">LVL {lvl.level}</div>
            <div className="mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-neon" style={{ width: `${Math.round(lvl.pct * 100)}%` }} />
            </div>
          </div>
        </motion.button>
      )}
    </div>
  );
}
