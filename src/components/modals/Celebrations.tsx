import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Shield, Sparkles, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import { BADGES, TIER_NAMES } from '../../lib/gamification';
import { formatArea, formatDistance, formatDuration, formatPace, paceUnit } from '../../lib/format';
import { useAppStore } from '../../store/useAppStore';
import type { Celebration } from '../../types';
import { BadgeIcon } from '../ui/badgeIcons';
import { Medal, RoutePreview, StatBlock } from '../ui/primitives';

function Rays() {
  return (
    <motion.div
      className="pointer-events-none absolute left-1/2 top-[30%] h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2"
      animate={{ rotate: 360 }}
      transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
      style={{
        background: 'repeating-conic-gradient(from 0deg, rgba(200,255,0,0.12) 0deg 8deg, transparent 8deg 22deg)',
        maskImage: 'radial-gradient(circle, black 20%, transparent 68%)',
        WebkitMaskImage: 'radial-gradient(circle, black 20%, transparent 68%)'
      }}
    />
  );
}

function Confetti() {
  const pieces = Array.from({ length: 26 }, (_, i) => i);
  const colors = ['#C8FF00', '#FF6B00', '#FFFFFF', '#F7C948', '#EC4899'];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((i) => (
        <motion.span
          key={i}
          className="absolute top-[28%] h-2.5 w-1.5 rounded-sm"
          style={{ left: '50%', background: colors[i % colors.length] }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{
            x: Math.cos((i / pieces.length) * Math.PI * 2) * (120 + (i % 5) * 30),
            y: Math.sin((i / pieces.length) * Math.PI * 2) * (120 + (i % 4) * 30) + 220,
            opacity: 0,
            rotate: 360 + i * 40
          }}
          transition={{ duration: 1.6 + (i % 3) * 0.3, ease: 'easeOut' }}
        />
      ))}
    </div>
  );
}

function Shell({ children, onClose, cta = 'Weiter' }: { children: ReactNode; onClose: () => void; cta?: string }) {
  return (
    <motion.div
      className="absolute inset-0 z-[60] flex flex-col items-center justify-center bg-black/75 px-6 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <Rays />
      <Confetti />
      <motion.div
        initial={{ scale: 0.6, y: 40, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: 'spring', damping: 16, stiffness: 220 }}
        className="relative flex w-full max-w-[360px] flex-col items-center text-center"
      >
        {children}
        <button onClick={onClose} className="btn-neon mt-7 w-full py-4 text-lg">
          {cta}
        </button>
      </motion.div>
    </motion.div>
  );
}

function SummaryCard({ c, onClose }: { c: Extract<Celebration, { kind: 'summary' }>; onClose: () => void }) {
  const units = useAppStore((s) => s.settings.units);
  const discovered = useAppStore((s) => s.progress.discovered);
  const a = c.activity;
  const d = formatDistance(a.distanceM, units);
  return (
    <motion.div className="absolute inset-0 z-[60] flex items-end bg-black/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className="glass no-scrollbar max-h-[92%] w-full overflow-y-auto rounded-t-[30px] p-5 pb-[max(env(safe-area-inset-bottom),20px)]"
      >
        <div className="label-xs !text-neon">Aktivität gespeichert</div>
        <h2 className="headline mt-1 text-3xl text-white">{a.name}</h2>
        <RoutePreview coords={a.preview} className="mt-4 h-44 w-full" />
        <div className="mt-4 grid grid-cols-3 gap-3">
          <StatBlock label="Distanz" value={d.value} unit={d.unit} big />
          <StatBlock label="Dauer" value={formatDuration(a.durationS)} />
          <StatBlock label="Pace" value={formatPace(a.distanceM, a.durationS, units)} unit={paceUnit(units)} />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 rounded-2xl bg-white/5 p-3">
          <StatBlock label="Neue Fläche" value={formatArea(a.newAreaM2, units)} />
          <StatBlock label="Max. Kombo" value={`${a.maxMultiplier.toFixed(1).replace('.', ',')}x`} />
          <div>
            <div className="label-xs">XP-Gewinn</div>
            <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.3 }} className="headline text-xl text-neon">
              +{a.xp}
            </motion.div>
          </div>
        </div>
        {a.landmarks.length > 0 && (
          <div className="mt-4">
            <div className="label-xs mb-2">Neu entdeckte Wahrzeichen</div>
            <div className="space-y-2">
              {a.landmarks.map((id) => (
                <div key={id} className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#F7C948]/20 to-transparent p-2.5">
                  <Medal tier={3} size={36} icon={<Trophy size={16} />} />
                  <div>
                    <div className="text-sm font-bold text-white">{discovered[id]?.name ?? 'Wahrzeichen'}</div>
                    <div className="text-[11px] text-white/50">{discovered[id]?.kind}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        <button onClick={onClose} className="btn-neon mt-6 w-full py-4 text-lg">
          Fertig
        </button>
      </motion.div>
    </motion.div>
  );
}

function Content({ c, onClose }: { c: Celebration; onClose: () => void }) {
  switch (c.kind) {
    case 'landmark':
      return (
        <Shell onClose={onClose} cta="Einsammeln">
          <motion.div
            initial={{ rotateY: 180, scale: 0.4 }}
            animate={{ rotateY: 0, scale: 1 }}
            transition={{ type: 'spring', damping: 12, delay: 0.1 }}
            style={{ perspective: 600 }}
          >
            <Medal tier={3} size={150} icon={<Trophy size={60} />} />
          </motion.div>
          <div className="headline mt-6 text-[13px] tracking-[0.2em] text-neon">Wahrzeichen entdeckt!</div>
          <h2 className="headline mt-2 text-3xl leading-tight text-white">{c.landmark.name}</h2>
          <div className="mt-1 text-sm text-white/55">{c.landmark.kind}</div>
          <div className="mt-4 rounded-full bg-neon/15 px-4 py-1.5 font-bold text-neon">+{c.xp} XP · Goldenes Medaillon</div>
        </Shell>
      );
    case 'badge': {
      const def = BADGES.find((b) => b.key === c.badgeKey);
      return (
        <Shell onClose={onClose} cta="Stark!">
          <motion.div initial={{ rotate: -200, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', damping: 11 }}>
            <Medal tier={c.tier} size={150} icon={def ? <BadgeIcon icon={def.icon} size={58} /> : <Sparkles size={58} />} />
          </motion.div>
          <div className="headline mt-6 text-[13px] tracking-[0.2em] text-neon">Abzeichen freigeschaltet</div>
          <h2 className="headline mt-2 text-3xl text-white">{def?.title}</h2>
          <div className="mt-1 text-lg font-bold text-white/80">Stufe {TIER_NAMES[c.tier]}</div>
        </Shell>
      );
    }
    case 'crest':
      return (
        <Shell onClose={onClose} cta="Weiter erobern">
          <motion.div initial={{ y: -80, scale: 0.4 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', damping: 10 }}>
            <div className="relative grid h-36 w-36 place-items-center">
              <Shield size={140} className={c.level === 3 ? 'text-[#F7C948]' : c.level === 2 ? 'text-[#D5DBDB]' : 'text-[#E59866]'} fill="currentColor" strokeWidth={1.2} />
              <span className="headline absolute text-3xl text-ink">{c.level === 3 ? '100%' : c.level === 2 ? '50%' : '25%'}</span>
            </div>
          </motion.div>
          <div className="headline mt-4 text-[13px] tracking-[0.2em] text-neon">Kiez-Wappen freigeschaltet</div>
          <h2 className="headline mt-2 text-3xl text-white">{c.district}</h2>
          <div className="mt-1 text-sm text-white/60">{c.level === 3 ? 'Kiez-Meister! Komplett erkundet.' : `${c.level === 2 ? 'Silber' : 'Bronze'}-Wappen für deinen Kiez`}</div>
        </Shell>
      );
    case 'quest':
      return (
        <Shell onClose={onClose} cta="Belohnung kassieren">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', damping: 9 }} className="grid h-32 w-32 place-items-center rounded-[32px] bg-neon shadow-neon">
            <Trophy size={64} className="text-ink" />
          </motion.div>
          <div className="headline mt-6 text-[13px] tracking-[0.2em] text-neon">Wochen-Quest geschafft</div>
          <h2 className="headline mt-2 text-2xl leading-tight text-white">{c.title}</h2>
          <div className="mt-4 rounded-full bg-neon/15 px-4 py-1.5 font-bold text-neon">+{c.xp} XP</div>
        </Shell>
      );
    case 'mystery':
      return (
        <Shell onClose={onClose} cta="Nächstes Abenteuer">
          <motion.div initial={{ rotate: 45, scale: 0 }} animate={{ rotate: 45, scale: 1 }} transition={{ type: 'spring', damping: 9 }} className="grid h-28 w-28 place-items-center rounded-3xl border-4 border-neon bg-ink shadow-neon">
            <Gift size={52} className="-rotate-45 text-neon" />
          </motion.div>
          <div className="headline mt-8 text-[13px] tracking-[0.2em] text-neon">Mystery Drop gefunden!</div>
          <h2 className="headline mt-2 text-3xl text-white">Geheimziel erreicht</h2>
          <div className="mt-4 rounded-full bg-neon/15 px-4 py-1.5 font-bold text-neon">+{c.xp} Bonus-XP</div>
        </Shell>
      );
    case 'summary':
      return <SummaryCard c={c} onClose={onClose} />;
  }
}

const ids = new WeakMap<Celebration, number>();
let nextId = 1;
function keyOf(c: Celebration): number {
  let k = ids.get(c);
  if (!k) {
    k = nextId++;
    ids.set(c, k);
  }
  return k;
}

export default function Celebrations() {
  const current = useAppStore((s) => s.celebrations[0]);
  const dismiss = useAppStore((s) => s.dismissCelebration);
  return (
    <AnimatePresence mode="wait">
      {current && <Content key={keyOf(current)} c={current} onClose={dismiss} />}
    </AnimatePresence>
  );
}
