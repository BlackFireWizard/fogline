import { motion } from 'framer-motion';
import { Check, Flame } from 'lucide-react';
import { computeStreak, dayKey, DAY_MS, startOfWeek } from '../../lib/time';
import { useAppStore } from '../../store/useAppStore';
import { BottomSheet } from '../ui/primitives';

const LABELS = ['M', 'D', 'M', 'D', 'F', 'S', 'S'];

function motivation(streak: number, today: boolean): string {
  if (streak === 0) return 'Jede Serie beginnt mit einem ersten Schritt. Geh heute raus und entzünde die Flamme!';
  if (!today) return `Deine ${streak}-Tage-Serie wartet auf dich – eine kurze Runde heute hält die Flamme am Leben.`;
  if (streak < 3) return 'Stark! Bleib dran – drei Tage in Folge machen aus Bewegung eine Gewohnheit.';
  if (streak < 7) return 'Du bist im Flow. Noch ein paar Tage bis zur vollen Woche!';
  return 'Unaufhaltsam! Deine Stadt kennt dich schon beim Vornamen.';
}

export default function StreakModal() {
  const open = useAppStore((s) => s.sheet === 'streak');
  const setSheet = useAppStore((s) => s.setSheet);
  const days = useAppStore((s) => s.streak.days);
  const now = Date.now();
  const streak = computeStreak(days, now);
  const set = new Set(days);
  const monday = startOfWeek(now);
  const todayKey = dayKey(now);
  const best = (() => {
    const sorted = [...days].sort();
    let b = 0, cur = 0, prev = 0;
    for (const d of sorted) {
      const t = new Date(`${d}T12:00:00`).getTime();
      cur = prev && Math.round((t - prev) / DAY_MS) === 1 ? cur + 1 : 1;
      b = Math.max(b, cur);
      prev = t;
    }
    return b;
  })();

  return (
    <BottomSheet open={open} onClose={() => setSheet(null)} title="Tages-Serie">
      <div className="flex flex-col items-center pb-2">
        <motion.div
          initial={{ scale: 0.6, rotate: -10 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', damping: 10 }}
          className="relative grid h-28 w-28 place-items-center"
        >
          <div className="absolute inset-0 rounded-full bg-streak/25 blur-2xl" />
          <Flame size={92} className="relative text-streak drop-shadow-[0_0_24px_rgba(255,107,0,0.8)]" fill="#FF6B00" />
          <span className="headline absolute bottom-3 text-3xl text-white drop-shadow">{streak}</span>
        </motion.div>
        <div className="headline mt-1 text-3xl text-white">{streak === 1 ? '1 Tag' : `${streak} Tage`}</div>
        <p className="mt-1 max-w-[300px] text-center text-sm text-white/60">{motivation(streak, set.has(todayKey))}</p>

        <div className="mt-5 grid w-full grid-cols-7 gap-2">
          {LABELS.map((l, i) => {
            const ts = monday + i * DAY_MS;
            const key = dayKey(ts);
            const done = set.has(key);
            const isToday = key === todayKey;
            const future = ts > now;
            return (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <span className={`text-[11px] font-bold ${isToday ? 'text-neon' : 'text-white/45'}`}>{l}</span>
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className={`grid h-10 w-10 place-items-center rounded-full border ${
                    done ? 'border-streak bg-streak text-ink' : isToday ? 'border-neon/60 bg-neon/10' : future ? 'border-white/5 bg-white/[0.02]' : 'border-white/10 bg-white/5'
                  }`}
                >
                  {done ? <Check size={18} strokeWidth={3.5} /> : <span className="text-[11px] text-white/35">{new Date(ts).getDate()}</span>}
                </motion.div>
              </div>
            );
          })}
        </div>
        <div className="mt-5 grid w-full grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/5 p-3">
            <div className="label-xs">Längste Serie</div>
            <div className="headline text-2xl text-white">{best} Tage</div>
          </div>
          <div className="rounded-2xl bg-white/5 p-3">
            <div className="label-xs">Aktive Tage gesamt</div>
            <div className="headline text-2xl text-white">{days.length}</div>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
