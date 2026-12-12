import { motion } from 'framer-motion';
import { Check, Shield, Target } from 'lucide-react';
import { QUESTS } from '../../lib/gamification';
import { formatArea, formatNumber } from '../../lib/format';
import { useAppStore } from '../../store/useAppStore';
import { MysteryGenerator } from '../modals/MysterySheet';
import { ProgressBar } from '../ui/primitives';
import TabPanel from './TabPanel';

const CREST_COLORS = ['rgba(255,255,255,0.15)', '#E59866', '#D5DBDB', '#F7C948'];

function daysLeftInWeek(): number {
  const d = new Date();
  const dow = (d.getDay() + 6) % 7;
  return 7 - dow;
}

export default function TerritoryTab() {
  const districts = useAppStore((s) => s.districts);
  const prog = useAppStore((s) => s.districtProgress);
  const crests = useAppStore((s) => s.progress.crests);
  const quests = useAppStore((s) => s.quests);
  const total = useAppStore((s) => s.totalExploredM2);
  const units = useAppStore((s) => s.settings.units);
  const source = useAppStore((s) => s.districtSource);

  const sorted = [...districts].sort((a, b) => (prog[b.id]?.pct ?? 0) - (prog[a.id]?.pct ?? 0));

  return (
    <TabPanel title="Gebiete & Quests" kicker="Erobere deine Stadt">
      <div className="relative overflow-hidden rounded-[24px] border border-neon/25 bg-gradient-to-br from-neon/15 via-slate2 to-slate2 p-4">
        <div className="label-xs !text-neon">Insgesamt freigelegt</div>
        <div className="headline mt-1 text-4xl text-white">{formatArea(total, units)}</div>
        <div className="mt-1 text-xs text-white/55">
          {districts.length} Stadtteile · {source === 'network' || source === 'cache' ? 'Echte Grenzen (OpenStreetMap)' : 'Generierte Kiez-Sektoren'}
        </div>
      </div>

      <h2 className="headline mb-2 mt-6 text-xl text-white">Wochen-Quests</h2>
      <div className="mb-2 text-xs text-white/50">Noch {daysLeftInWeek()} Tage · Reset jeden Montag</div>
      <div className="space-y-2.5">
        {QUESTS.map((q, i) => {
          const v = q.value(quests);
          const done = quests.completed.includes(q.id);
          const pct = Math.min(100, (v / q.target) * 100);
          return (
            <motion.div
              key={q.id}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
              className={`rounded-2xl border p-3.5 ${done ? 'border-neon/40 bg-neon/[0.07]' : 'border-white/[0.08] bg-slate2'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-[14px] font-bold leading-snug text-white">{q.title}</div>
                {done ? (
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-neon text-ink">
                    <Check size={14} strokeWidth={3.5} />
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-bold text-neon">+{q.xp} XP</span>
                )}
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <ProgressBar pct={pct} height={6} />
                <span className="shrink-0 text-[11px] font-semibold text-white/55">{q.format(v)}</span>
              </div>
            </motion.div>
          );
        })}
      </div>

      <h2 className="headline mb-2 mt-7 flex items-center gap-2 text-xl text-white">
        <Target size={20} className="text-neon" /> Mystery Drop
      </h2>
      <div className="rounded-[22px] border border-white/[0.08] bg-slate2 p-4">
        <p className="mb-3 text-sm text-white/60">Generiere ein geheimes Ziel im unentdeckten Nebel und folge dem Richtungspfeil.</p>
        <MysteryGenerator />
      </div>

      <h2 className="headline mb-2 mt-7 text-xl text-white">Kiez-Meister</h2>
      <div className="space-y-2.5">
        {sorted.length === 0 && <div className="rounded-2xl bg-slate2 p-4 text-sm text-white/55">Stadtteile werden geladen …</div>}
        {sorted.map((d) => {
          const p = prog[d.id]?.pct ?? 0;
          const level = crests[d.id] ?? 0;
          return (
            <div key={d.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-slate2 p-3.5">
              <div className="relative grid h-12 w-12 shrink-0 place-items-center">
                <Shield size={46} style={{ color: CREST_COLORS[level] }} fill={level ? CREST_COLORS[level] : 'transparent'} strokeWidth={1.5} />
                <span className={`headline absolute text-[11px] ${level ? 'text-ink' : 'text-white/40'}`}>{level ? ['', '25', '50', '100'][level] : '—'}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[15px] font-bold text-white">{d.name}</span>
                  <span className="headline shrink-0 text-base text-neon">{formatNumber(p, 1)} %</span>
                </div>
                <div className="mt-1.5">
                  <ProgressBar pct={p} height={6} />
                </div>
                <div className="mt-1 flex justify-between text-[10px] font-semibold text-white/40">
                  <span>{formatArea(prog[d.id]?.exploredM2 ?? 0, units)} erkundet</span>
                  <span>Wappen bei 25 · 50 · 100 %</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </TabPanel>
  );
}
