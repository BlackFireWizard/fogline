import { AnimatePresence, motion } from 'framer-motion';
import { AtSign, Bell, Check, ChevronLeft, Footprints, Loader2, MapPin, Rocket, Smartphone, Watch, X, Zap } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { local } from '../../services/storageService';
import { useAppStore } from '../../store/useAppStore';
import type { AvatarKind, Profile, Units } from '../../types';
import { AvatarImg } from '../ui/primitives';
import { SLIDES } from './IntroSlides';

type Stage = 'intro' | 'name' | 'username' | 'units' | 'motivation' | 'sources' | 'avatar' | 'setup' | 'summary' | 'permissions';
const ORDER: Stage[] = ['intro', 'name', 'username', 'units', 'motivation', 'sources', 'avatar', 'setup', 'summary', 'permissions'];

const MOTIVATIONS = ['Mehr spazieren gehen', 'Mehr laufen', 'Entdecken und Wahrzeichen sammeln', 'Sich mit Freunden messen'];
const SOURCES: { id: string; icon: ReactNode }[] = [
  { id: 'Mein Handy', icon: <Smartphone size={18} /> },
  { id: 'Apple Watch', icon: <Watch size={18} /> },
  { id: 'Garmin', icon: <Watch size={18} /> },
  { id: 'Strava', icon: <Zap size={18} /> },
  { id: 'Andere Uhr oder App', icon: <Footprints size={18} /> }
];
const TAKEN = new Set(['admin', 'fogline', 'runner', 'max', 'anna', 'daniel', 'hannah', 'test', 'berlin', 'laufen', 'neon']);

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 20);
}

function Title({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="mb-6">
      <h1 className="headline text-[38px] leading-[0.95] text-white">{children}</h1>
      {sub && <p className="mt-3 text-[15px] text-white/55">{sub}</p>}
    </div>
  );
}

function Choice({ label, on, onClick, icon }: { label: string; on: boolean; onClick: () => void; icon?: ReactNode }) {
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-4 text-left transition ${on ? 'border-neon bg-neon/10' : 'border-white/10 bg-white/[0.04]'}`}
    >
      {icon && <span className={on ? 'text-neon' : 'text-white/60'}>{icon}</span>}
      <span className="flex-1 text-[16px] font-semibold text-white">{label}</span>
      <span className={`grid h-6 w-6 place-items-center rounded-full border-2 ${on ? 'border-neon bg-neon text-ink' : 'border-white/25'}`}>{on && <Check size={14} strokeWidth={3.5} />}</span>
    </motion.button>
  );
}

type PermState = 'idle' | 'granted' | 'denied' | 'pending';

export default function Onboarding({ onFinish }: { onFinish: (demo: boolean) => void }) {
  const existing = useAppStore((s) => s.profile);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const setProfile = useAppStore((s) => s.setProfile);
  const setPosition = useAppStore((s) => s.setPosition);
  const [stage, setStage] = useState<Stage>('intro');
  const [slide, setSlide] = useState(0);
  const [name, setName] = useState(existing?.name ?? '');
  const [username, setUsername] = useState(existing?.username ?? '');
  const [userCheck, setUserCheck] = useState<'idle' | 'checking' | 'ok' | 'taken' | 'invalid'>('idle');
  const [units, setUnits] = useState<Units>(existing?.units ?? 'metric');
  const [motivations, setMotivations] = useState<string[]>(existing?.motivations ?? []);
  const [sources, setSources] = useState<string[]>(existing?.sources ?? ['Mein Handy']);
  const [avatar, setAvatar] = useState<AvatarKind>(existing?.avatar ?? 'mia');
  const [setupPct, setSetupPct] = useState(0);
  const [perms, setPerms] = useState<Record<'location' | 'motion' | 'notify', PermState>>({ location: 'idle', motion: 'idle', notify: 'idle' });

  const idx = ORDER.indexOf(stage);
  const progress = ((idx + (stage === 'intro' ? slide / SLIDES.length : 0)) / (ORDER.length - 1)) * 100;

  // live username availability check (debounced)
  useEffect(() => {
    if (stage !== 'username') return;
    if (!username) {
      setUserCheck('idle');
      return;
    }
    if (!/^[a-z0-9._]{3,20}$/.test(username)) {
      setUserCheck('invalid');
      return;
    }
    setUserCheck('checking');
    const t = window.setTimeout(() => setUserCheck(TAKEN.has(username) ? 'taken' : 'ok'), 550);
    return () => clearTimeout(t);
  }, [username, stage]);

  useEffect(() => {
    if (stage === 'username' && !username && name) setUsername(slugify(name));
  }, [stage, name, username]);

  // animated setup screen
  useEffect(() => {
    if (stage !== 'setup') return;
    setSetupPct(0);
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / 2600);
      setSetupPct(Math.round((1 - Math.pow(1 - k, 2.2)) * 100));
      if (k < 1) raf = requestAnimationFrame(tick);
      else window.setTimeout(() => setStage('summary'), 350);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stage]);

  const setupText = useMemo(() => {
    if (setupPct < 30) return 'Karte wird vorbereitet …';
    if (setupPct < 60) return 'Nebel wird über deine Stadt gelegt …';
    if (setupPct < 90) return 'Wahrzeichen werden versteckt …';
    return 'Fast fertig!';
  }, [setupPct]);

  const canNext = (() => {
    switch (stage) {
      case 'name':
        return name.trim().length >= 2;
      case 'username':
        return userCheck === 'ok';
      case 'motivation':
        return motivations.length > 0;
      case 'sources':
        return sources.length > 0;
      default:
        return true;
    }
  })();

  const next = () => {
    if (stage === 'intro' && slide < SLIDES.length - 1) {
      setSlide(slide + 1);
      return;
    }
    if (stage === 'avatar') saveProfile();
    const n = ORDER[idx + 1];
    if (n) setStage(n);
  };
  const back = () => {
    if (stage === 'intro') {
      if (slide > 0) setSlide(slide - 1);
      return;
    }
    if (stage === 'summary' || stage === 'permissions') return;
    setStage(ORDER[idx - 1]);
  };

  const saveProfile = (override?: Partial<Profile>) => {
    const p: Profile = {
      name: name.trim() || 'Entdecker:in',
      username: username || 'entdecker',
      units,
      motivations,
      sources,
      avatar,
      createdAt: existing?.createdAt ?? Date.now(),
      ...override
    };
    setProfile(p);
    updateSettings({ units: p.units });
  };

  const quickDemo = () => {
    saveProfile({ name: name.trim() || 'Alex', username: username || 'alex.runner', motivations: ['Entdecken und Wahrzeichen sammeln'], sources: ['Mein Handy'] });
    onFinish(true);
  };

  const askLocation = () => {
    if (!('geolocation' in navigator)) {
      setPerms((p) => ({ ...p, location: 'denied' }));
      return;
    }
    setPerms((p) => ({ ...p, location: 'pending' }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lng: pos.coords.longitude, lat: pos.coords.latitude };
        setPosition(here);
        local.setLastPos(here);
        setPerms((p) => ({ ...p, location: 'granted' }));
      },
      () => setPerms((p) => ({ ...p, location: 'denied' })),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const askMotion = async () => {
    const DME = (window as unknown as { DeviceMotionEvent?: { requestPermission?: () => Promise<'granted' | 'denied'> } }).DeviceMotionEvent;
    if (DME?.requestPermission) {
      try {
        const r = await DME.requestPermission();
        setPerms((p) => ({ ...p, motion: r === 'granted' ? 'granted' : 'denied' }));
      } catch {
        setPerms((p) => ({ ...p, motion: 'denied' }));
      }
    } else setPerms((p) => ({ ...p, motion: 'granted' }));
  };

  const askNotify = async () => {
    if (!('Notification' in window)) {
      setPerms((p) => ({ ...p, notify: 'denied' }));
      return;
    }
    try {
      const r = await Notification.requestPermission();
      setPerms((p) => ({ ...p, notify: r === 'granted' ? 'granted' : 'denied' }));
    } catch {
      setPerms((p) => ({ ...p, notify: 'denied' }));
    }
  };

  const showFooter = stage !== 'setup' && stage !== 'summary' && stage !== 'permissions';

  return (
    <div className="absolute inset-0 z-[80] flex flex-col bg-ink">
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-neon/10 blur-3xl" />
      {/* header */}
      <div className="relative z-10 flex items-center gap-3 px-5 pt-[max(env(safe-area-inset-top),16px)]">
        <button
          onClick={back}
          className={`grid h-9 w-9 place-items-center rounded-full bg-white/5 ${stage === 'intro' && slide === 0 ? 'invisible' : ''}`}
          aria-label="Zurück"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full rounded-full bg-neon" animate={{ width: `${progress}%` }} transition={{ type: 'spring', damping: 24 }} />
        </div>
        {stage !== 'permissions' && stage !== 'setup' && (
          <button onClick={quickDemo} className="rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-white/45 hover:text-white/80">
            Schnellstart (Demo)
          </button>
        )}
      </div>

      <div className="no-scrollbar relative z-10 flex-1 overflow-y-auto px-6 pt-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={stage === 'intro' ? `intro-${slide}` : stage}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.28 }}
            className="h-full"
          >
            {stage === 'intro' && (
              <div className="flex h-full flex-col">
                {SLIDES[slide].visual}
                <h1 className="headline mt-8 text-[36px] leading-[0.95] text-white">{SLIDES[slide].title}</h1>
                <p className="mt-3 text-[15px] text-white/55">{SLIDES[slide].body}</p>
                <div className="mt-6 flex gap-1.5">
                  {SLIDES.map((_, i) => (
                    <button key={i} onClick={() => setSlide(i)} className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-7 bg-neon' : 'w-1.5 bg-white/25'}`} aria-label={`Slide ${i + 1}`} />
                  ))}
                </div>
              </div>
            )}

            {stage === 'name' && (
              <>
                <Title sub="So begrüßen wir dich in der App.">Wie heißt du?</Title>
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 30))}
                  onKeyDown={(e) => e.key === 'Enter' && canNext && next()}
                  placeholder="Dein Vorname"
                  className="headline w-full border-b-2 border-white/15 bg-transparent pb-3 text-4xl text-white placeholder:text-white/20 focus:border-neon focus:outline-none"
                />
              </>
            )}

            {stage === 'username' && (
              <>
                <Title sub="Damit dich deine Freunde finden können.">Wähle einen Benutzernamen</Title>
                <div className={`flex items-center gap-2 border-b-2 pb-3 ${userCheck === 'ok' ? 'border-neon' : userCheck === 'taken' || userCheck === 'invalid' ? 'border-streak' : 'border-white/15'}`}>
                  <AtSign size={30} className="text-white/40" />
                  <input
                    autoFocus
                    value={username}
                    onChange={(e) => setUsername(slugify(e.target.value))}
                    onKeyDown={(e) => e.key === 'Enter' && canNext && next()}
                    placeholder="benutzername"
                    className="headline w-full bg-transparent text-3xl lowercase text-white placeholder:text-white/20 focus:outline-none"
                  />
                  {userCheck === 'checking' && <Loader2 size={22} className="animate-spin text-white/50" />}
                  {userCheck === 'ok' && <Check size={24} className="text-neon" strokeWidth={3} />}
                  {(userCheck === 'taken' || userCheck === 'invalid') && <X size={24} className="text-streak" strokeWidth={3} />}
                </div>
                <div className="mt-3 text-sm">
                  {userCheck === 'ok' && <span className="text-neon">@{username} ist verfügbar!</span>}
                  {userCheck === 'taken' && <span className="text-streak">@{username} ist leider schon vergeben.</span>}
                  {userCheck === 'invalid' && <span className="text-streak">3–20 Zeichen: Kleinbuchstaben, Zahlen, Punkt und Unterstrich.</span>}
                  {userCheck === 'checking' && <span className="text-white/50">Verfügbarkeit wird geprüft …</span>}
                </div>
              </>
            )}

            {stage === 'units' && (
              <>
                <Title sub="Du kannst das später jederzeit ändern.">Welche Einheiten?</Title>
                <div className="grid grid-cols-2 gap-3">
                  {(['metric', 'imperial'] as const).map((u) => (
                    <motion.button
                      key={u}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setUnits(u)}
                      className={`flex h-36 flex-col items-center justify-center rounded-3xl border-2 ${units === u ? 'border-neon bg-neon/10' : 'border-white/10 bg-white/[0.04]'}`}
                    >
                      <span className={`headline text-3xl ${units === u ? 'text-neon' : 'text-white'}`}>{u === 'metric' ? 'KM · M' : 'MI · FT'}</span>
                      <span className="mt-1 text-xs text-white/50">{u === 'metric' ? 'Kilometer & Meter' : 'Meilen & Fuß'}</span>
                    </motion.button>
                  ))}
                </div>
              </>
            )}

            {stage === 'motivation' && (
              <>
                <Title sub="Mehrfachauswahl möglich.">Was motiviert dich?</Title>
                <div className="space-y-2.5">
                  {MOTIVATIONS.map((m) => (
                    <Choice key={m} label={m} on={motivations.includes(m)} onClick={() => setMotivations((x) => (x.includes(m) ? x.filter((y) => y !== m) : [...x, m]))} />
                  ))}
                </div>
              </>
            )}

            {stage === 'sources' && (
              <>
                <Title sub="Womit zeichnest du deine Aktivitäten auf?">Tracking-Quellen</Title>
                <div className="space-y-2.5">
                  {SOURCES.map((s) => (
                    <Choice key={s.id} icon={s.icon} label={s.id} on={sources.includes(s.id)} onClick={() => setSources((x) => (x.includes(s.id) ? x.filter((y) => y !== s.id) : [...x, s.id]))} />
                  ))}
                </div>
                <p className="mt-4 text-xs text-white/40">Uhren & Apps importierst du per GPX-Datei im Aktivitäten-Tab.</p>
              </>
            )}

            {stage === 'avatar' && (
              <>
                <Title sub="Er oder sie läuft für dich über die Karte.">Dein Läufer-Avatar</Title>
                <div className="grid grid-cols-2 gap-3">
                  {(['mia', 'leo'] as const).map((a) => (
                    <motion.button
                      key={a}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setAvatar(a)}
                      className={`relative flex flex-col items-center rounded-3xl border-2 pb-4 pt-6 ${avatar === a ? 'border-neon bg-neon/10' : 'border-white/10 bg-white/[0.04]'}`}
                    >
                      <div className="animate-floaty">
                        <AvatarImg kind={a} size={110} ring={avatar === a} id={`pick-${a}`} />
                      </div>
                      <div className="mt-2 h-2 w-16 rounded-full bg-black/60 blur-sm" />
                      <span className={`headline mt-2 text-2xl ${avatar === a ? 'text-neon' : 'text-white'}`}>{a === 'mia' ? 'Mia' : 'Leo'}</span>
                      {avatar === a && (
                        <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-neon text-ink">
                          <Check size={14} strokeWidth={3.5} />
                        </span>
                      )}
                    </motion.button>
                  ))}
                </div>
              </>
            )}

            {stage === 'setup' && (
              <div className="flex h-full flex-col items-center justify-center pb-16 text-center">
                <div className="relative grid h-48 w-48 place-items-center">
                  <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
                    <circle cx="50" cy="50" r="44" stroke="rgba(255,255,255,0.08)" strokeWidth="6" fill="none" />
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      stroke="#C8FF00"
                      strokeWidth="6"
                      fill="none"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 44}
                      strokeDashoffset={2 * Math.PI * 44 * (1 - setupPct / 100)}
                      style={{ filter: 'drop-shadow(0 0 6px #C8FF00)' }}
                    />
                  </svg>
                  <span className="headline text-5xl text-white">{setupPct}%</span>
                </div>
                <div className="headline mt-8 text-2xl text-white">Wir richten alles ein</div>
                <div className="mt-2 text-sm text-white/55">{setupText}</div>
              </div>
            )}

            {stage === 'summary' && (
              <div className="flex flex-col items-center pt-4 text-center">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', damping: 11 }}>
                  <AvatarImg kind={avatar} size={128} ring id="summary" />
                </motion.div>
                <h1 className="headline mt-6 text-[44px] leading-none text-white">Alles bereit!</h1>
                <p className="mt-2 text-white/55">Willkommen, {name || 'Entdecker:in'}.</p>
                <div className="mt-6 w-full space-y-2 rounded-3xl border border-white/10 bg-slate2 p-4 text-left">
                  {[
                    ['Benutzername', `@${username}`],
                    ['Einheiten', units === 'metric' ? 'KM · M' : 'MI · FT'],
                    ['Motivation', motivations.join(', ')],
                    ['Quellen', sources.join(', ')],
                    ['Avatar', avatar === 'mia' ? 'Mia' : 'Leo']
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 border-b border-white/5 pb-2 last:border-0 last:pb-0">
                      <span className="label-xs mt-0.5">{k}</span>
                      <span className="text-right text-sm font-semibold text-white">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {stage === 'permissions' && (
              <>
                <Title sub="Damit FOGLINE den Nebel in Echtzeit lüften kann.">Berechtigungen</Title>
                <div className="space-y-3">
                  {(
                    [
                      { k: 'location', icon: <MapPin size={22} />, t: 'Standort', d: 'Zum Aufzeichnen deiner Wege und Freilegen des Nebels.', fn: askLocation },
                      { k: 'motion', icon: <Footprints size={22} />, t: 'Bewegung', d: 'Für Schrittfrequenz & bessere Pace-Werte.', fn: () => void askMotion() },
                      { k: 'notify', icon: <Bell size={22} />, t: 'Mitteilungen', d: 'Streak-Erinnerungen & neue Wahrzeichen.', fn: () => void askNotify() }
                    ] as const
                  ).map((p) => {
                    const st = perms[p.k];
                    return (
                      <div key={p.k} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-neon/15 text-neon">{p.icon}</span>
                        <div className="flex-1">
                          <div className="text-[15px] font-bold text-white">{p.t}</div>
                          <div className="text-xs text-white/50">{p.d}</div>
                        </div>
                        <button
                          onClick={p.fn}
                          disabled={st === 'granted' || st === 'pending'}
                          className={`min-w-[86px] rounded-full px-3 py-2 text-xs font-bold ${
                            st === 'granted' ? 'bg-neon text-ink' : st === 'denied' ? 'bg-streak/20 text-streak' : 'bg-white/10 text-white'
                          }`}
                        >
                          {st === 'granted' ? 'Erlaubt ✓' : st === 'denied' ? 'Abgelehnt' : st === 'pending' ? '…' : 'Erlauben'}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-4 text-xs text-white/40">Ohne Standort kannst du alles mit dem eingebauten Walk-Simulator testen.</p>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="relative z-10 px-6 pb-[max(env(safe-area-inset-bottom),20px)] pt-4">
        {showFooter && (
          <button onClick={next} disabled={!canNext} className="btn-neon w-full py-4 text-lg">
            {stage === 'intro' && slide < SLIDES.length - 1 ? 'Weiter' : stage === 'intro' ? 'Los geht’s' : stage === 'avatar' ? 'Einrichten' : 'Weiter'}
          </button>
        )}
        {stage === 'summary' && (
          <button onClick={() => setStage('permissions')} className="btn-neon w-full py-4 text-lg">
            Weiter
          </button>
        )}
        {stage === 'permissions' && (
          <button onClick={() => onFinish(false)} className="btn-neon flex w-full items-center justify-center gap-2 py-4 text-lg">
            <Rocket size={20} /> Ab in den Nebel
          </button>
        )}
      </div>
    </div>
  );
}
