import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Gauge, Route, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TIER_NAMES } from '../../lib/gamification';
import type { Tier } from '../../types';
import { Medal } from '../ui/primitives';

function FogHero() {
  return (
    <div className="relative mx-auto h-[300px] w-full max-w-[340px] overflow-hidden rounded-[32px] border border-white/10 bg-[#0E1016]">
      <svg viewBox="0 0 340 300" className="absolute inset-0 h-full w-full">
        <defs>
          <pattern id="streets" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(-15)">
            <path d="M0 17 H34 M17 0 V34" stroke="#3A3628" strokeWidth="2.5" />
          </pattern>
          <mask id="reveal">
            <rect width="340" height="300" fill="white" />
            <path d="M40 260 C90 220 80 170 140 150 S220 120 230 80 S290 40 310 30" stroke="black" strokeWidth="56" fill="none" strokeLinecap="round" style={{ filter: 'blur(6px)' }} />
          </mask>
        </defs>
        <rect width="340" height="300" fill="url(#streets)" />
        <rect width="340" height="300" fill="#1A1C24" opacity="0.94" mask="url(#reveal)" />
        <path
          d="M40 260 C90 220 80 170 140 150 S220 120 230 80 S290 40 310 30"
          stroke="#C8FF00"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          style={{ filter: 'drop-shadow(0 0 8px #C8FF00)', animation: 'fl-draw 2.2s ease-in-out forwards', strokeDashoffset: 1 }}
        />
      </svg>
      <motion.div
        className="absolute right-6 top-5 grid h-12 w-12 place-items-center rounded-full bg-neon text-ink shadow-neon"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 2, type: 'spring' }}
      >
        <span className="headline text-sm">DU</span>
      </motion.div>
    </div>
  );
}

function StatCards() {
  const cards = [
    { icon: <Route size={18} />, l: 'Distanz', v: '5,42', u: 'km', r: -6 },
    { icon: <Gauge size={18} />, l: 'Pace', v: `5'31"`, u: '/km', r: 4 },
    { icon: <Clock size={18} />, l: 'Dauer', v: '29:54', u: '', r: -3 }
  ];
  return (
    <div className="relative mx-auto flex h-[300px] w-full max-w-[340px] flex-col items-center justify-center gap-3">
      {cards.map((c, i) => (
        <motion.div
          key={c.l}
          initial={{ opacity: 0, x: i % 2 ? 80 : -80, rotate: 0 }}
          animate={{ opacity: 1, x: (i - 1) * 18, rotate: c.r }}
          transition={{ delay: 0.15 * i, type: 'spring', damping: 14 }}
          className="glass flex w-[250px] items-center gap-3 rounded-3xl p-4 shadow-card"
        >
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-neon text-ink">{c.icon}</span>
          <div>
            <div className="label-xs">{c.l}</div>
            <div className="headline text-3xl text-white">
              {c.v}
              <span className="ml-1 text-sm not-italic text-white/45">{c.u}</span>
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function Map3D() {
  const blocks = [
    [20, 30, 40, 60], [80, 20, 50, 90], [150, 40, 40, 50], [210, 10, 60, 120], [40, 120, 60, 40], [140, 130, 50, 70], [220, 160, 50, 40]
  ];
  return (
    <div className="relative mx-auto h-[300px] w-full max-w-[340px]" style={{ perspective: 700 }}>
      <motion.div
        initial={{ rotateX: 30 }}
        animate={{ rotateX: 55, rotateZ: -18 }}
        transition={{ duration: 1.6, ease: 'easeOut' }}
        className="absolute left-1/2 top-1/2 h-[260px] w-[290px] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-white/10"
        style={{
          transformStyle: 'preserve-3d',
          background: 'linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px) 0 0/26px 26px, linear-gradient(0deg, rgba(255,255,255,0.05) 1px, transparent 1px) 0 0/26px 26px, #12141B'
        }}
      >
        {blocks.map(([x, y, w, h], i) => (
          <motion.div
            key={i}
            className="absolute rounded-md"
            initial={{ translateZ: 0 }}
            animate={{ translateZ: 10 + (i % 3) * 14 }}
            transition={{ delay: 0.4 + i * 0.08 }}
            style={{ left: x, top: y, width: w, height: h, background: 'linear-gradient(135deg,#323849,#1C1F28)', boxShadow: '0 0 0 1px rgba(255,255,255,0.06)' }}
          />
        ))}
        <div className="absolute left-[30px] top-[100px] h-[6px] w-[230px] rotate-[18deg] rounded-full bg-neon shadow-neon" />
      </motion.div>
      <motion.div
        initial={{ y: -60, opacity: 0, rotateY: 180 }}
        animate={{ y: 0, opacity: 1, rotateY: 0 }}
        transition={{ delay: 1, type: 'spring', damping: 10 }}
        className="absolute left-1/2 top-6 -translate-x-1/2"
      >
        <Medal tier={3} size={90} icon={<Trophy size={38} />} />
      </motion.div>
    </div>
  );
}

function TierCarousel() {
  const [t, setT] = useState<Tier>(1);
  useEffect(() => {
    const id = window.setInterval(() => setT((x) => ((x % 4) + 1) as Tier), 1400);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="relative mx-auto flex h-[300px] w-full max-w-[340px] flex-col items-center justify-center">
      <div className="flex items-end gap-3">
        {([1, 2, 3, 4] as Tier[]).map((tier) => (
          <motion.div key={tier} animate={{ scale: tier === t ? 1.25 : 0.8, opacity: tier === t ? 1 : 0.45, y: tier === t ? -14 : 0 }} transition={{ type: 'spring', damping: 14 }}>
            <Medal tier={tier} size={66} icon={<Trophy size={26} />} />
          </motion.div>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={t} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="headline mt-8 text-3xl" style={{ color: t === 4 ? '#C8FF00' : '#fff' }}>
          {TIER_NAMES[t]}
        </motion.div>
      </AnimatePresence>
      <div className="mt-1 text-sm text-white/50">Bronze → Silber → Gold → Onyx</div>
    </div>
  );
}

export const SLIDES = [
  { title: 'Erfasse Läufe & Spaziergänge. Sammle die Welt.', body: 'Jeder Schritt lüftet den Nebel über deiner Stadt.', visual: <FogHero /> },
  { title: 'Erfasse jeden Lauf oder Spaziergang', body: 'Distanz, Pace und Dauer – live und übersichtlich.', visual: <StatCards /> },
  { title: 'Sammle echte Wahrzeichen', body: 'Komm einem Wahrzeichen auf 50 Meter nahe und schalte sein goldenes Medaillon frei.', visual: <Map3D /> },
  { title: 'Bring jedes Abzeichen aufs nächste Level', body: 'Stufen-Badges für Kilometer, Ausdauer, Wochen und Wahrzeichen.', visual: <TierCarousel /> }
];
