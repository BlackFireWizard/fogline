import { motion } from 'framer-motion';
import { Crown, MapPin, Trophy } from 'lucide-react';
import { useState } from 'react';
import { aggregate } from '../../lib/gamification';
import { formatNumber } from '../../lib/format';
import { useAppStore } from '../../store/useAppStore';
import { AvatarImg } from '../ui/primitives';
import TabPanel from './TabPanel';

interface Entry {
  id: string;
  name: string;
  handle: string;
  color: string;
  weekKm: number;
  areaKm2: number;
  districts: number;
  live?: boolean;
  me?: boolean;
}

const FRIENDS: Entry[] = [
  { id: 'daniel', name: 'Daniel', handle: 'dani.runs', color: '#38BDF8', weekKm: 31.4, areaKm2: 4.8, districts: 6, live: true },
  { id: 'hannah', name: 'Hannah', handle: 'hannah_walks', color: '#F472B6', weekKm: 18.2, areaKm2: 3.1, districts: 4, live: true },
  { id: 'sophie', name: 'Sophie', handle: 'sophie.k', color: '#A78BFA', weekKm: 24.9, areaKm2: 2.6, districts: 3 },
  { id: 'jonas', name: 'Jonas', handle: 'jonas_42', color: '#FBBF24', weekKm: 12.7, areaKm2: 1.9, districts: 2 },
  { id: 'mehmet', name: 'Mehmet', handle: 'memo.moves', color: '#34D399', weekKm: 9.3, areaKm2: 1.2, districts: 2 },
  { id: 'lea', name: 'Lea', handle: 'lea.lauft', color: '#FB7185', weekKm: 6.1, areaKm2: 0.8, districts: 1 }
];

const CLUBS = [
  { name: 'Spree Runners', members: 128, km: 2140, color: '#38BDF8' },
  { name: 'Kiez Läufer', members: 86, km: 1675, color: '#C8FF00' },
  { name: 'Nebelbrecher', members: 54, km: 1190, color: '#F472B6' },
  { name: 'Morgenmuffel e.V.', members: 31, km: 640, color: '#FBBF24' }
];

export default function FriendsTab() {
  const [mode, setMode] = useState<'km' | 'area'>('km');
  const profile = useAppStore((s) => s.profile);
  const activities = useAppStore((s) => s.activities);
  const progress = useAppStore((s) => s.progress);
  const total = useAppStore((s) => s.totalExploredM2);
  const crests = useAppStore((s) => s.progress.crests);
  const stats = aggregate(activities, progress);
  const me: Entry = {
    id: 'me',
    name: profile?.name ?? 'Du',
    handle: profile?.username ?? 'du',
    color: '#C8FF00',
    weekKm: stats.thisWeekKm,
    areaKm2: total / 1_000_000,
    districts: Object.values(crests).filter((l) => l > 0).length,
    me: true
  };
  const list = [...FRIENDS, me].sort((a, b) => (mode === 'km' ? b.weekKm - a.weekKm : b.areaKm2 - a.areaKm2));
  const maxV = Math.max(...list.map((e) => (mode === 'km' ? e.weekKm : e.areaKm2)), 0.001);
  const myClubKm = 1675 + stats.thisWeekKm;

  return (
    <TabPanel title="Freunde & Club" kicker="Miteinander, gegeneinander">
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-full bg-white/5 p-1">
        <button onClick={() => setMode('km')} className={`rounded-full py-2 text-xs font-bold ${mode === 'km' ? 'bg-neon text-ink' : 'text-white/65'}`}>
          Kilometer diese Woche
        </button>
        <button onClick={() => setMode('area')} className={`rounded-full py-2 text-xs font-bold ${mode === 'area' ? 'bg-neon text-ink' : 'text-white/65'}`}>
          Eroberte Fläche
        </button>
      </div>

      <div className="space-y-2">
        {list.map((e, i) => {
          const v = mode === 'km' ? e.weekKm : e.areaKm2;
          return (
            <motion.div
              key={e.id}
              layout
              className={`flex items-center gap-3 rounded-2xl border p-3 ${e.me ? 'border-neon/50 bg-neon/[0.08]' : 'border-white/[0.08] bg-slate2'}`}
            >
              <div className={`headline w-6 text-center text-lg ${i === 0 ? 'text-[#F7C948]' : 'text-white/40'}`}>{i === 0 ? <Crown size={18} className="mx-auto" /> : i + 1}</div>
              {e.me ? (
                <AvatarImg kind={profile?.avatar ?? 'mia'} size={40} id="lb" />
              ) : (
                <div className="headline grid h-10 w-10 place-items-center rounded-full border-[3px] bg-ink text-white" style={{ borderColor: e.color }}>
                  {e.name[0]}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[14px] font-bold text-white">{e.me ? `${e.name} (Du)` : e.name}</span>
                  {e.live && <span className="rounded-full bg-red-500/90 px-1.5 text-[9px] font-black text-white">LIVE</span>}
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <motion.div className="h-full rounded-full" style={{ background: e.color }} initial={{ width: 0 }} animate={{ width: `${(v / maxV) * 100}%` }} />
                </div>
                <div className="mt-1 flex gap-3 text-[10px] font-semibold text-white/40">
                  <span>@{e.handle}</span>
                  <span className="flex items-center gap-0.5">
                    <MapPin size={9} /> {e.districts} Kieze
                  </span>
                </div>
              </div>
              <div className="headline text-right text-lg text-white">
                {formatNumber(v, mode === 'km' ? 1 : 2)}
                <span className="ml-0.5 text-[10px] not-italic text-white/45">{mode === 'km' ? 'km' : 'km²'}</span>
              </div>
            </motion.div>
          );
        })}
      </div>

      <h2 className="headline mb-2 mt-7 flex items-center gap-2 text-xl text-white">
        <Trophy size={20} className="text-neon" /> Club-Vergleich
      </h2>
      <div className="rounded-[22px] border border-white/[0.08] bg-slate2 p-4">
        <div className="mb-3 text-xs text-white/55">
          Dein Club: <span className="font-bold text-neon">Kiez Läufer</span> · Monatswertung
        </div>
        <div className="space-y-3">
          {CLUBS.map((c) => {
            const km = c.name === 'Kiez Läufer' ? myClubKm : c.km;
            return (
              <div key={c.name}>
                <div className="flex justify-between text-[13px] font-bold">
                  <span className={c.name === 'Kiez Läufer' ? 'text-neon' : 'text-white'}>{c.name}</span>
                  <span className="text-white/70">{formatNumber(km, 0)} km</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                  <motion.div className="h-full rounded-full" style={{ background: c.color }} initial={{ width: 0 }} animate={{ width: `${(km / 2200) * 100}%` }} />
                </div>
                <div className="mt-0.5 text-[10px] text-white/40">{c.members} Mitglieder</div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-4 text-center text-[11px] text-white/35">Freunde & Clubs sind in dieser Version simuliert.</p>
    </TabPanel>
  );
}
