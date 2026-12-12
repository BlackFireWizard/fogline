import { motion } from 'framer-motion';
import { FileUp, Footprints, Landmark, PlayCircle, Trash2, Zap } from 'lucide-react';
import { useRef, useState } from 'react';
import { aggregate } from '../../lib/gamification';
import { formatArea, formatDate, formatDistance, formatDuration, formatPace, formatTime, paceUnit } from '../../lib/format';
import { controller } from '../../services/sessionController';
import { deleteActivity, getActivity } from '../../services/storageService';
import { useAppStore } from '../../store/useAppStore';
import type { ActivityMeta } from '../../types';
import { RoutePreview } from '../ui/primitives';
import TabPanel from './TabPanel';

const TYPE_LABEL: Record<ActivityMeta['type'], string> = { run: 'Lauf', walk: 'Spaziergang', import: 'GPX-Import' };

function ActivityCard({ a, i }: { a: ActivityMeta; i: number }) {
  const units = useAppStore((s) => s.settings.units);
  const activities = useAppStore((s) => s.activities);
  const setActivities = useAppStore((s) => s.setActivities);
  const d = formatDistance(a.distanceM, units);
  const [confirm, setConfirm] = useState(false);

  const replay = async () => {
    const full = await getActivity(a.id);
    if (!full) return;
    useAppStore.getState().setTab('map');
    await controller.replay(full.points, a.name);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i, 8) * 0.04 }}
      className="rounded-[22px] border border-white/[0.08] bg-slate2 p-3"
    >
      <div className="flex gap-3">
        <RoutePreview coords={a.preview} className="h-[88px] w-[88px] shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="label-xs">
              {formatDate(a.startedAt)} · {formatTime(a.startedAt)}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${a.type === 'run' ? 'bg-neon/15 text-neon' : a.type === 'import' ? 'bg-sky-400/15 text-sky-300' : 'bg-white/10 text-white/70'}`}>
              {TYPE_LABEL[a.type]}
            </span>
          </div>
          <h3 className="headline mt-0.5 truncate text-lg text-white">{a.name}</h3>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="headline text-2xl text-white">
              {d.value}
              <span className="ml-0.5 text-xs not-italic text-white/45">{d.unit}</span>
            </span>
            <span className="text-xs font-semibold text-white/60">{formatDuration(a.durationS)}</span>
            <span className="text-xs font-semibold text-white/60">
              {formatPace(a.distanceM, a.durationS, units)}
              {paceUnit(units)}
            </span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] font-semibold text-white/60">
        <span className="rounded-full bg-white/5 px-2 py-1">🌫 {formatArea(a.newAreaM2, units)} freigelegt</span>
        {a.landmarks.length > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-[#F7C948]/15 px-2 py-1 text-[#FFE58A]">
            <Landmark size={11} /> {a.landmarks.length}
          </span>
        )}
        {a.maxMultiplier > 1 && (
          <span className="flex items-center gap-1 rounded-full bg-neon/10 px-2 py-1 text-neon">
            <Zap size={11} /> {a.maxMultiplier.toFixed(1).replace('.', ',')}x
          </span>
        )}
        <span className="ml-auto text-neon">+{a.xp} XP</span>
      </div>
      <div className="mt-2 flex gap-2">
        <button onClick={replay} className="btn-ghost flex flex-1 items-center justify-center gap-1.5 py-2 text-xs">
          <PlayCircle size={14} /> Wiedergabe
        </button>
        {confirm ? (
          <button
            onClick={async () => {
              await deleteActivity(a.id);
              setActivities(activities.filter((x) => x.id !== a.id));
            }}
            className="flex-1 rounded-full bg-red-500/80 py-2 text-xs font-bold text-white"
          >
            Wirklich löschen?
          </button>
        ) : (
          <button onClick={() => setConfirm(true)} className="btn-ghost grid w-10 place-items-center py-2" aria-label="Aktivität löschen">
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </motion.article>
  );
}

export default function ActivitiesTab() {
  const activities = useAppStore((s) => s.activities);
  const progress = useAppStore((s) => s.progress);
  const units = useAppStore((s) => s.settings.units);
  const toast = useAppStore((s) => s.toast);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const stats = aggregate(activities, progress);
  const week = formatDistance(stats.thisWeekKm * 1000, units, 1);
  const total = formatDistance(stats.totalKm * 1000, units, 1);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      await controller.importGpx(f);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Import fehlgeschlagen', 'orange');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <TabPanel title="Aktivitäten" kicker="Deine Historie">
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { l: 'Diese Woche', v: week.value, u: week.unit },
          { l: 'Gesamt', v: total.value, u: total.unit },
          { l: 'Aktivitäten', v: String(stats.activities), u: '' }
        ].map((s) => (
          <div key={s.l} className="rounded-2xl border border-white/[0.08] bg-slate2 p-3">
            <div className="label-xs">{s.l}</div>
            <div className="headline mt-1 text-2xl text-white">
              {s.v}
              <span className="ml-0.5 text-xs not-italic text-white/45">{s.u}</span>
            </div>
          </div>
        ))}
      </div>

      <button
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        className="mt-4 flex w-full items-center gap-3 rounded-[22px] border border-dashed border-neon/40 bg-neon/[0.06] p-4 text-left transition active:scale-[0.99]"
      >
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-neon text-ink">
          <FileUp size={22} />
        </span>
        <span className="flex-1">
          <span className="headline block text-base text-white">{busy ? 'Wird importiert …' : 'GPX importieren'}</span>
          <span className="block text-xs text-white/55">Apple Watch, Garmin oder Strava – der Nebel wird animiert nachträglich freigelegt</span>
        </span>
      </button>
      <input ref={fileRef} type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />

      <div className="mt-5 space-y-3">
        {activities.length === 0 ? (
          <div className="flex flex-col items-center rounded-[22px] border border-white/[0.08] bg-slate2 px-6 py-10 text-center">
            <Footprints size={36} className="text-neon" />
            <div className="headline mt-3 text-xl text-white">Noch keine Aktivitäten</div>
            <p className="mt-1 text-sm text-white/55">Tippe auf START, um deinen ersten Lauf oder Spaziergang aufzuzeichnen – oder lade Test-Daten im Profil.</p>
          </div>
        ) : (
          activities.map((a, i) => <ActivityCard key={a.id} a={a} i={i} />)
        )}
      </div>
    </TabPanel>
  );
}
