import { motion } from 'framer-motion';
import { MAP_STYLE_META } from '../map/mapStyles';
import { useAppStore } from '../../store/useAppStore';
import { BottomSheet } from '../ui/primitives';

export function StyleOrb({ colors, active, pattern }: { colors: [string, string, string]; active: boolean; pattern?: 'grid' | 'studs' }) {
  return (
    <div className={`relative h-[74px] w-[74px] rounded-full ${active ? 'ring-[3px] ring-neon ring-offset-2 ring-offset-[#16181F]' : ''}`}>
      <div
        className="absolute inset-0 overflow-hidden rounded-full"
        style={{
          background: `radial-gradient(circle at 30% 25%, ${colors[2]} 0%, ${colors[0]} 55%, #000 120%)`,
          boxShadow: 'inset -8px -10px 18px rgba(0,0,0,0.55), inset 6px 6px 14px rgba(255,255,255,0.12), 0 8px 18px rgba(0,0,0,0.5)'
        }}
      >
        <div
          className="absolute inset-0 opacity-80"
          style={{
            background:
              pattern === 'studs'
                ? 'radial-gradient(circle, rgba(255,255,255,0.35) 2px, transparent 3px) 0 0/10px 10px'
                : `linear-gradient(115deg, transparent 42%, ${colors[1]} 44%, ${colors[1]} 49%, transparent 51%), linear-gradient(25deg, transparent 60%, ${colors[1]}AA 62%, ${colors[1]}AA 65%, transparent 67%)`
          }}
        />
        <div className="absolute left-[18%] top-[12%] h-[28%] w-[38%] -rotate-12 rounded-full bg-white/30 blur-[3px]" />
      </div>
    </div>
  );
}

export default function MapStyleSheet() {
  const open = useAppStore((s) => s.sheet === 'mapStyle');
  const setSheet = useAppStore((s) => s.setSheet);
  const current = useAppStore((s) => s.settings.mapStyle);
  const update = useAppStore((s) => s.updateSettings);
  return (
    <BottomSheet open={open} onClose={() => setSheet(null)} title="Kartenstil" subtitle="Wähle die Optik deiner Stadt">
      <div className="grid grid-cols-3 gap-x-3 gap-y-5 pb-2 pt-1">
        {MAP_STYLE_META.map((m) => (
          <motion.button key={m.id} whileTap={{ scale: 0.94 }} onClick={() => update({ mapStyle: m.id })} className="flex flex-col items-center gap-2 text-center">
            <StyleOrb colors={m.colors} active={current === m.id} pattern={m.id === 'toy' ? 'studs' : 'grid'} />
            <div>
              <div className={`text-[13px] font-bold ${current === m.id ? 'text-neon' : 'text-white'}`}>{m.name}</div>
              <div className="text-[10px] leading-tight text-white/45">{m.desc}</div>
            </div>
          </motion.button>
        ))}
      </div>
    </BottomSheet>
  );
}
