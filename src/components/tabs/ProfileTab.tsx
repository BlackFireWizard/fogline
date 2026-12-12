import { motion } from 'framer-motion';
import { Database, Hourglass, Monitor, RefreshCcw, RotateCcw, Smartphone, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { aggregate, BADGES, levelFromXp, nextThreshold, TIER_NAMES, tierFor } from '../../lib/gamification';
import { formatArea, formatDistance, formatNumber } from '../../lib/format';
import { controller } from '../../services/sessionController';
import { useAppStore } from '../../store/useAppStore';
import { BadgeIcon } from '../ui/badgeIcons';
import { AvatarImg, Medal, ProgressBar, Toggle } from '../ui/primitives';
import TabPanel from './TabPanel';

function SettingRow({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5">
      <div>
        <div className="text-[14px] font-semibold text-white">{title}</div>
        {desc && <div className="text-[11px] text-white/45">{desc}</div>}
      </div>
      {children}
    </div>
  );
}

export default function ProfileTab() {
  const profile = useAppStore((s) => s.profile);
  const progress = useAppStore((s) => s.progress);
  const activities = useAppStore((s) => s.activities);
  const landmarks = useAppStore((s) => s.landmarks);
  const settings = useAppStore((s) => s.settings);
  const update = useAppStore((s) => s.updateSettings);
  const total = useAppStore((s) => s.totalExploredM2);
  const setOnboarded = useAppStore((s) => s.setOnboarded);
  const setTab = useAppStore((s) => s.setTab);
  const [confirmReset, setConfirmReset] = useState(false);
  const [shift, setShift] = useState(settings.timeShiftDays);
  const stats = aggregate(activities, progress);
  const lvl = levelFromXp(progress.xp);
  const discovered = Object.values(progress.discovered).sort((a, b) => b.at - a.at);
  const units = settings.units;
  const totalD = formatDistance(stats.totalKm * 1000, units, 1);

  return (
    <TabPanel title="Abzeichen" kicker="Profil & Erfolge">
      <div className="flex items-center gap-4 rounded-[24px] border border-white/[0.08] bg-gradient-to-br from-slate2 to-ink p-4">
        <AvatarImg kind={profile?.avatar ?? 'mia'} size={76} ring id="profile" />
        <div className="min-w-0 flex-1">
          <div className="headline truncate text-2xl text-white">{profile?.name}</div>
          <div className="text-sm text-white/50">@{profile?.username}</div>
          <div className="mt-2 flex items-center gap-2">
            <span className="headline rounded-full bg-neon px-2 py-0.5 text-xs text-ink">LVL {lvl.level}</span>
            <div className="flex-1">
              <ProgressBar pct={lvl.pct * 100} height={6} />
            </div>
          </div>
          <div className="mt-1 text-[10px] font-semibold text-white/40">
            {formatNumber(lvl.current)} / {formatNumber(lvl.needed)} XP bis Level {lvl.level + 1}
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {[
          { l: 'Distanz', v: `${totalD.value} ${totalD.unit}` },
          { l: 'Freigelegt', v: formatArea(total, units) },
          { l: 'Stunden', v: formatNumber(stats.hours, 1) },
          { l: 'Wahrzeichen', v: `${discovered.length}/${landmarks.length}` },
          { l: 'Mystery Drops', v: String(progress.mysteriesFound) },
          { l: 'Beste Kombo', v: `${progress.maxMultiplierEver.toFixed(1).replace('.', ',')}x` }
        ].map((s) => (
          <div key={s.l} className="rounded-2xl border border-white/[0.08] bg-slate2 p-3">
            <div className="label-xs">{s.l}</div>
            <div className="headline mt-1 truncate text-base text-white">{s.v}</div>
          </div>
        ))}
      </div>

      <h2 className="headline mb-3 mt-7 text-xl text-white">Stufen-Abzeichen</h2>
      <div className="space-y-2.5">
        {BADGES.map((b) => {
          const tier = tierFor(b, stats);
          const nt = nextThreshold(b, stats);
          return (
            <div key={b.key} className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-slate2 p-3.5">
              <Medal tier={tier} size={58} icon={<BadgeIcon icon={b.icon} size={24} />} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[15px] font-bold text-white">{b.title}</span>
                  <span className="text-[11px] font-bold" style={{ color: tier === 4 ? '#C8FF00' : tier ? '#FFE58A' : 'rgba(255,255,255,0.35)' }}>
                    {TIER_NAMES[tier]}
                  </span>
                </div>
                <div className="text-[11px] text-white/45">{b.desc}</div>
                <div className="mt-2 flex items-center gap-2">
                  <ProgressBar pct={nt.pct * 100} height={5} />
                  <span className="shrink-0 text-[10px] font-semibold text-white/50">
                    {nt.next === null ? 'Max' : `${formatNumber(nt.value, nt.value < 10 ? 1 : 0)} / ${nt.next}${b.unit && b.unit !== 'x' ? ` ${b.unit}` : ''}`}
                  </span>
                </div>
                <div className="mt-1.5 flex gap-1">
                  {[1, 2, 3, 4].map((t) => (
                    <span key={t} className={`h-1 flex-1 rounded-full ${t <= tier ? (t === 4 ? 'bg-neon' : 'bg-[#F7C948]') : 'bg-white/10'}`} />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="headline mb-3 mt-7 text-xl text-white">Wahrzeichen-Medaillons</h2>
      {discovered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-slate2 p-4 text-sm text-white/55">
          Noch keine Wahrzeichen entdeckt. Lauf auf 50 m an ein <span className="font-bold text-neon">?</span> im Nebel heran!
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {discovered.map((d, i) => (
            <motion.div
              key={d.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: Math.min(i, 12) * 0.03 }}
              className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-slate2 px-2 py-3 text-center"
            >
              <Medal tier={3} size={54} icon={<Trophy size={22} />} />
              <div className="mt-2 line-clamp-2 text-[11px] font-bold leading-tight text-white">{d.name}</div>
              <div className="text-[9px] text-white/40">{d.kind}</div>
            </motion.div>
          ))}
        </div>
      )}

      <h2 className="headline mb-3 mt-7 text-xl text-white">Einstellungen</h2>
      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[22px] border border-white/[0.08] bg-slate2">
        <SettingRow title="Einheiten" desc="Distanzen & Pace">
          <div className="grid grid-cols-2 rounded-full bg-white/5 p-0.5">
            {(['metric', 'imperial'] as const).map((u) => (
              <button key={u} onClick={() => update({ units: u })} className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${settings.units === u ? 'bg-neon text-ink' : 'text-white/60'}`}>
                {u === 'metric' ? 'KM · M' : 'MI · FT'}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow title="Hardcore-Modus „Wieder-Zuwachsen“" desc="Wege, die älter als 180 Tage sind, wachsen wieder zu">
          <Toggle
            on={settings.hardcore}
            onChange={(v) => {
              update({ hardcore: v });
              void controller.onRegrowSettingsChanged();
            }}
            label="Hardcore-Modus"
          />
        </SettingRow>
        {settings.hardcore && (
          <div className="px-4 py-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[13px] font-semibold text-white">
                <Hourglass size={15} className="text-neon" /> Zeitraffer (Demo)
              </span>
              <span className="headline text-sm text-neon">+{shift} Tage</span>
            </div>
            <input
              type="range"
              min={0}
              max={365}
              step={5}
              value={shift}
              onChange={(e) => setShift(Number(e.target.value))}
              onPointerUp={() => {
                update({ timeShiftDays: shift });
                void controller.onRegrowSettingsChanged();
              }}
              onKeyUp={() => {
                update({ timeShiftDays: shift });
                void controller.onRegrowSettingsChanged();
              }}
              className="mt-2 w-full"
              aria-label="Zeitraffer in Tagen"
            />
            <div className="text-[10px] text-white/40">Simuliert die Zukunft: Wege verblassen, sobald ihr letzter Besuch 180 Tage zurückliegt.</div>
          </div>
        )}
        <SettingRow title="Darstellung" desc="Desktop: Smartphone-Rahmen oder Vollbild">
          <div className="grid grid-cols-2 rounded-full bg-white/5 p-0.5">
            <button onClick={() => update({ frameMode: 'phone' })} className={`grid place-items-center rounded-full px-3 py-1.5 ${settings.frameMode === 'phone' ? 'bg-neon text-ink' : 'text-white/60'}`} aria-label="Smartphone-Rahmen">
              <Smartphone size={14} />
            </button>
            <button onClick={() => update({ frameMode: 'full' })} className={`grid place-items-center rounded-full px-3 py-1.5 ${settings.frameMode === 'full' ? 'bg-neon text-ink' : 'text-white/60'}`} aria-label="Vollbild">
              <Monitor size={14} />
            </button>
          </div>
        </SettingRow>
      </div>

      <div className="mt-3 space-y-2">
        <button onClick={() => void controller.loadDemoData()} className="btn-ghost flex w-full items-center justify-center gap-2 py-3.5 text-sm">
          <Database size={16} className="text-neon" /> Test-Daten laden
        </button>
        <button
          onClick={() => {
            setTab('map');
            setOnboarded(false);
          }}
          className="btn-ghost flex w-full items-center justify-center gap-2 py-3.5 text-sm"
        >
          <RotateCcw size={16} /> Onboarding neu starten
        </button>
        <button onClick={() => void controller.rebuildFromPoints()} className="btn-ghost flex w-full items-center justify-center gap-2 py-3.5 text-sm">
          <RefreshCcw size={16} /> Nebelkarte neu berechnen
        </button>
        {confirmReset ? (
          <div className="flex gap-2">
            <button onClick={() => setConfirmReset(false)} className="btn-ghost flex-1 py-3.5 text-sm">
              Abbrechen
            </button>
            <button
              onClick={() => {
                setConfirmReset(false);
                void controller.resetAll();
              }}
              className="flex-1 rounded-full bg-red-500 py-3.5 text-sm font-bold text-white"
            >
              Endgültig löschen
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmReset(true)} className="flex w-full items-center justify-center gap-2 rounded-full border border-red-500/40 py-3.5 text-sm font-semibold text-red-400">
            <Trash2 size={16} /> Test-Daten zurücksetzen
          </button>
        )}
      </div>
      <p className="mt-6 text-center text-[10px] text-white/30">FOGLINE 1.0 · Karten © OpenFreeMap, OpenStreetMap · Wetter: Open-Meteo</p>
    </TabPanel>
  );
}
