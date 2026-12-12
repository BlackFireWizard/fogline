import { motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';
import type { HeatMode } from '../../types';
import { BottomSheet } from '../ui/primitives';

export const HEAT_META: { id: HeatMode; name: string; desc: string; bg: string }[] = [
  { id: 'none', name: 'Keine', desc: 'Keine Visualisierung', bg: 'linear-gradient(135deg,#1F2430,#0E1016)' },
  { id: 'heat', name: 'Wärmekarte', desc: 'Neongrünes Leuchten entlang deiner Strecken', bg: 'radial-gradient(circle at 50% 60%, #F4FFD1 0%, #C8FF00 18%, rgba(60,110,0,0.8) 45%, #0E1016 75%)' },
  { id: 'skyline', name: 'Skyline', desc: 'Jeder Besuch setzt ein Stockwerk drauf', bg: 'linear-gradient(0deg,#0E1016 0 20%,transparent 20%), repeating-linear-gradient(90deg,#4D7C0F 0 10px,#C8FF00 10px 14px,#0E1016 14px 18px)' },
  { id: 'thermal', name: 'Wärmebild', desc: 'Thermalkamera: Violett bis Weißglut', bg: 'linear-gradient(90deg,#3B0764,#EC4899,#F97316,#FEF08A)' }
];

export default function HeatSheet() {
  const open = useAppStore((s) => s.sheet === 'heat');
  const setSheet = useAppStore((s) => s.setSheet);
  const mode = useAppStore((s) => s.settings.heatMode);
  const update = useAppStore((s) => s.updateSettings);
  const count = useAppStore((s) => s.activities.length);
  return (
    <BottomSheet open={open} onClose={() => setSheet(null)} title="Wärmekarte der Läufe" subtitle={`${count} Aktivitäten fließen in die Visualisierung ein`}>
      <div className="space-y-2.5">
        {HEAT_META.map((h) => (
          <motion.button
            key={h.id}
            whileTap={{ scale: 0.98 }}
            onClick={() => update({ heatMode: h.id })}
            className={`flex w-full items-center gap-4 rounded-2xl border p-2.5 text-left ${mode === h.id ? 'border-neon bg-neon/10' : 'border-white/10 bg-white/[0.03]'}`}
          >
            <div className="h-14 w-20 shrink-0 rounded-xl" style={{ background: h.bg }} />
            <div>
              <div className={`headline text-lg ${mode === h.id ? 'text-neon' : 'text-white'}`}>{h.name}</div>
              <div className="text-xs text-white/55">{h.desc}</div>
            </div>
          </motion.button>
        ))}
      </div>
    </BottomSheet>
  );
}
