import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Footprints, LocateFixed, MousePointerClick, Route, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { haversine } from '../../lib/geo';
import { enableGps, enableSimulator, walkSimulator } from '../../services/locationSources';
import { useAppStore, type SimSpeed } from '../../store/useAppStore';

const SPEEDS: { v: SimSpeed; label: string; sub: string }[] = [
  { v: 5, label: 'Gehen', sub: '5 km/h' },
  { v: 12, label: 'Laufen', sub: '12 km/h' },
  { v: 40, label: 'Sprint', sub: '40 km/h' }
];

function Joystick() {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef(false);
  const R = 30;

  const update = (clientX: number, clientY: number) => {
    const el = base.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let dx = clientX - (rect.left + rect.width / 2);
    let dy = clientY - (rect.top + rect.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > R) {
      dx = (dx / m) * R;
      dy = (dy / m) * R;
    }
    setKnob({ x: dx, y: dy });
    walkSimulator.setJoystick(dx / R, dy / R);
  };
  const end = () => {
    active.current = false;
    setKnob({ x: 0, y: 0 });
    walkSimulator.setJoystick(0, 0);
  };
  useEffect(() => () => walkSimulator.setJoystick(0, 0), []);

  return (
    <div
      ref={base}
      className="relative h-[96px] w-[96px] shrink-0 touch-none select-none rounded-full border border-white/10 bg-[radial-gradient(circle,rgba(255,255,255,0.08),rgba(255,255,255,0.02))]"
      onPointerDown={(e) => {
        active.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => active.current && update(e.clientX, e.clientY)}
      onPointerUp={end}
      onPointerCancel={end}
      aria-label="Joystick"
    >
      <div className="absolute inset-[18px] rounded-full border border-dashed border-white/10" />
      <div
        className="absolute left-1/2 top-1/2 grid h-10 w-10 place-items-center rounded-full bg-neon shadow-neon"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      >
        <Footprints size={16} className="text-ink" />
      </div>
    </div>
  );
}

function Chip({ on, onClick, icon, children }: { on: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
        on ? 'border-neon/60 bg-neon/15 text-neon' : 'border-white/10 bg-white/[0.04] text-white/55'
      }`}
      aria-pressed={on}
    >
      {icon}
      {children}
    </button>
  );
}

export default function WalkSimulatorPanel() {
  const sim = useAppStore((s) => s.simulator);
  const patch = useAppStore((s) => s.patchSimulator);
  const pos = useAppStore((s) => s.position);
  const recording = useAppStore((s) => s.session.active);
  const tab = useAppStore((s) => s.tab);

  useEffect(() => {
    walkSimulator.start();
    return () => walkSimulator.stop();
  }, []);

  const visible = sim.open && tab === 'map';
  const remaining = sim.walkTarget && pos ? haversine(pos, sim.walkTarget) : 0;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="glass absolute inset-x-3 z-30 rounded-[24px] p-3 shadow-card"
          style={{ bottom: `calc(max(env(safe-area-inset-bottom), 10px) + 76px)` }}
        >
          <div className="flex items-center gap-2">
            <div className="grid flex-1 grid-cols-2 gap-1 rounded-full bg-white/[0.06] p-1">
              <button
                onClick={enableSimulator}
                className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[12px] font-bold transition ${sim.source === 'sim' ? 'bg-neon text-ink' : 'text-white/60'}`}
              >
                <Footprints size={14} /> Simulator
              </button>
              <button
                onClick={enableGps}
                className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[12px] font-bold transition ${sim.source === 'gps' ? 'bg-neon text-ink' : 'text-white/60'}`}
              >
                <LocateFixed size={14} /> Echtes GPS
              </button>
            </div>
            <button onClick={() => patch({ open: false })} className="grid h-9 w-9 place-items-center rounded-full bg-white/10" aria-label="Simulator einklappen">
              <ChevronDown size={18} />
            </button>
          </div>

          {sim.source === 'gps' ? (
            <div className="mt-3 rounded-2xl bg-white/5 p-3 text-[13px] leading-snug text-white/75">
              {sim.gpsError ? <span className="text-streak">{sim.gpsError}</span> : 'GPS aktiv – geh nach draußen, der Nebel lichtet sich in Echtzeit. Tipp: Bildschirm anlassen, iOS pausiert GPS im Hintergrund.'}
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-3">
              <Joystick />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {SPEEDS.map((s) => (
                    <button
                      key={s.v}
                      onClick={() => patch({ speedKmh: s.v })}
                      className={`rounded-xl border py-1.5 text-center transition ${sim.speedKmh === s.v ? 'border-neon bg-neon text-ink' : 'border-white/10 bg-white/[0.04] text-white'}`}
                    >
                      <div className="text-[12px] font-extrabold leading-tight">{s.label}</div>
                      <div className={`text-[9px] font-semibold ${sim.speedKmh === s.v ? 'text-ink/70' : 'text-white/40'}`}>{s.sub}</div>
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <Chip on={sim.clickToWalk} onClick={() => patch({ clickToWalk: !sim.clickToWalk })} icon={<MousePointerClick size={13} />}>
                    Tippen = Hinlaufen
                  </Chip>
                  <Chip on={sim.followRoads} onClick={() => patch({ followRoads: !sim.followRoads })} icon={<Route size={13} />}>
                    Straßen
                  </Chip>
                </div>
                {sim.walkTarget ? (
                  <div className="flex items-center gap-2 rounded-xl bg-neon/10 px-2.5 py-1.5">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-neon opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-neon" />
                    </span>
                    <span className="flex-1 truncate text-[11px] font-bold text-neon">Unterwegs · noch {Math.round(remaining)} m</span>
                    <button onClick={() => walkSimulator.cancelPath()} className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-white">
                      <Square size={9} fill="white" /> Stopp
                    </button>
                  </div>
                ) : (
                  <div className="truncate px-1 text-[11px] text-white/45">
                    {sim.clickToWalk ? 'Tippe auf die Karte, um dorthin zu laufen' : 'Joystick oder WASD / Pfeiltasten'}
                    {recording ? '' : ' · ohne Aufzeichnung'}
                  </div>
                )}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
