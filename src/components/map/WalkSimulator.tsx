import { AnimatePresence, motion } from 'framer-motion';
import { Footprints, LocateFixed, MousePointerClick, Route, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { enableGps, enableSimulator, walkSimulator } from '../../services/locationSources';
import { useAppStore, type SimSpeed } from '../../store/useAppStore';
import { Toggle } from '../ui/primitives';

const SPEEDS: { v: SimSpeed; label: string; sub: string }[] = [
  { v: 5, label: 'Spazieren', sub: '5 km/h' },
  { v: 12, label: 'Laufen', sub: '12 km/h' },
  { v: 40, label: 'Sprint-Test', sub: '40 km/h' }
];

function Joystick() {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef(false);
  const R = 44;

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
      className="relative h-[120px] w-[120px] touch-none select-none rounded-full border border-white/10 bg-gradient-to-b from-white/10 to-white/[0.03]"
      onPointerDown={(e) => {
        active.current = true;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => active.current && update(e.clientX, e.clientY)}
      onPointerUp={end}
      onPointerCancel={end}
      aria-label="Joystick"
    >
      {['N', 'O', 'S', 'W'].map((d, i) => (
        <span
          key={d}
          className="absolute text-[9px] font-bold text-white/30"
          style={{
            left: i === 1 ? 'auto' : i === 3 ? 8 : '50%',
            right: i === 1 ? 8 : 'auto',
            top: i === 0 ? 6 : i === 2 ? 'auto' : '50%',
            bottom: i === 2 ? 6 : 'auto',
            transform: i % 2 === 0 ? 'translateX(-50%)' : 'translateY(-50%)'
          }}
        >
          {d === 'N' ? '▲' : d === 'S' ? '▼' : d === 'O' ? '▶' : '◀'}
        </span>
      ))}
      <div
        className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full bg-neon shadow-neon"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}

export default function WalkSimulatorPanel() {
  const sim = useAppStore((s) => s.simulator);
  const patch = useAppStore((s) => s.patchSimulator);
  const pos = useAppStore((s) => s.position);
  const recording = useAppStore((s) => s.session.active);

  useEffect(() => {
    walkSimulator.start();
    return () => walkSimulator.stop();
  }, []);

  return (
    <AnimatePresence>
      {sim.open && (
        <motion.div
          initial={{ x: -320, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -320, opacity: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 280 }}
          className={`glass absolute left-3 z-30 w-[284px] rounded-[24px] p-4 shadow-card ${recording ? 'top-[250px]' : 'top-[128px]'}`}
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="headline text-lg leading-none text-white">Walk-Simulator</div>
              <div className="mt-1 text-[11px] text-white/50">WASD / Pfeiltasten · Joystick · Karte antippen</div>
            </div>
            <button onClick={() => patch({ open: false })} className="grid h-8 w-8 place-items-center rounded-full bg-white/10" aria-label="Simulator einklappen">
              <X size={16} />
            </button>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-1 rounded-full bg-white/5 p-1">
            <button
              onClick={enableSimulator}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold ${sim.source === 'sim' ? 'bg-neon text-ink' : 'text-white/70'}`}
            >
              <Footprints size={14} /> Simulator
            </button>
            <button
              onClick={enableGps}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold ${sim.source === 'gps' ? 'bg-neon text-ink' : 'text-white/70'}`}
            >
              <LocateFixed size={14} /> Echtes GPS
            </button>
          </div>

          {sim.source === 'gps' ? (
            <div className="rounded-2xl bg-white/5 p-3 text-sm text-white/75">
              {sim.gpsError ? <span className="text-streak">{sim.gpsError}</span> : 'Hardware-GPS aktiv. Bewege dich draußen – der Nebel lichtet sich in Echtzeit.'}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <Joystick />
                <div className="flex flex-1 flex-col gap-1.5">
                  {SPEEDS.map((s) => (
                    <button
                      key={s.v}
                      onClick={() => patch({ speedKmh: s.v })}
                      className={`rounded-xl border px-2.5 py-1.5 text-left transition ${sim.speedKmh === s.v ? 'border-neon bg-neon/15' : 'border-white/10 bg-white/5'}`}
                    >
                      <div className={`text-[12px] font-bold ${sim.speedKmh === s.v ? 'text-neon' : 'text-white'}`}>{s.label}</div>
                      <div className="text-[10px] text-white/45">{s.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 space-y-2.5 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-[13px] font-semibold text-white/85">
                    <MousePointerClick size={15} className="text-neon" /> Klick auf Karte zum Hinlaufen
                  </span>
                  <Toggle on={sim.clickToWalk} onChange={(v) => patch({ clickToWalk: v })} label="Klick auf Karte zum Hinlaufen" />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-[13px] font-semibold text-white/85">
                    <Route size={15} className="text-neon" /> Straßen folgen (Routing)
                  </span>
                  <Toggle on={sim.followRoads} onChange={(v) => patch({ followRoads: v })} label="Straßen folgen" />
                </div>
              </div>
            </>
          )}
          {pos && (
            <div className="mt-3 font-mono text-[10px] text-white/35">
              {pos.lat.toFixed(5)}, {pos.lng.toFixed(5)}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
