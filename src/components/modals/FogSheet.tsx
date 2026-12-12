import { motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';
import type { FogStyleId } from '../../types';
import { BottomSheet, Toggle } from '../ui/primitives';

export const FOG_META: { id: FogStyleId; name: string; desc: string; bg: string }[] = [
  { id: 'none', name: 'Keiner', desc: 'Karte komplett sichtbar', bg: 'linear-gradient(135deg,#1F2430,#0E1016)' },
  { id: 'plain', name: 'Schlicht', desc: 'Eleganter dunkler Schleier', bg: 'linear-gradient(135deg,#2A2D36,#14161C)' },
  { id: 'classic', name: 'Klassisch', desc: 'Topografischer Dunst', bg: 'repeating-radial-gradient(circle at 30% 40%, #4A4C42 0 6px, #3A3C34 6px 7px)' },
  { id: 'clouds', name: 'Wolken', desc: 'Volumetrische Wolkendecke', bg: 'radial-gradient(circle at 30% 30%, #FFFFFF, #C9CFD8 60%, #9AA3B2)' },
  { id: 'snow', name: 'Schneefall', desc: 'Winterliche Schneedecke', bg: 'radial-gradient(circle at 30% 30%, #FFFFFF, #E3EDF8 60%, #B8CCE2)' },
  { id: 'leaves', name: 'Herbstlaub', desc: 'Goldgelb, Kupfer & Rostrot', bg: 'radial-gradient(circle at 25% 30%, #E8A317, #C8641E 45%, #7A3A1A)' },
  { id: 'dynamic', name: 'Dynamisch', desc: 'Nach Wetter & Jahreszeit', bg: 'conic-gradient(from 0deg,#E3EDF8,#E8A317,#C9CFD8,#2A2D36,#E3EDF8)' }
];

const RESOLVED_NAME: Record<string, string> = { plain: 'Schlicht', clouds: 'Wolken', snow: 'Schneefall', leaves: 'Herbstlaub', classic: 'Klassisch', none: 'Keiner' };

export default function FogSheet() {
  const open = useAppStore((s) => s.sheet === 'fog');
  const setSheet = useAppStore((s) => s.setSheet);
  const settings = useAppStore((s) => s.settings);
  const update = useAppStore((s) => s.updateSettings);
  const resolved = useAppStore((s) => s.resolvedFog);
  const weather = useAppStore((s) => s.weatherLabel);

  return (
    <BottomSheet open={open} onClose={() => setSheet(null)} title="Nebel" subtitle="Wie soll das Unentdeckte aussehen?" tall>
      <div className="grid grid-cols-2 gap-3">
        {FOG_META.map((f) => {
          const active = settings.fogStyle === f.id;
          return (
            <motion.button
              key={f.id}
              whileTap={{ scale: 0.96 }}
              onClick={() => update({ fogStyle: f.id })}
              className={`overflow-hidden rounded-2xl border text-left transition ${active ? 'border-neon shadow-neon' : 'border-white/10'} ${f.id === 'dynamic' ? 'col-span-2' : ''}`}
            >
              <div className="relative h-16" style={{ background: f.bg }}>
                <div className="absolute inset-y-0 left-1/2 w-6 -translate-x-1/2 rotate-12 bg-[#0E1016] blur-[3px]" />
                <div className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 rotate-12 bg-neon/80" />
              </div>
              <div className="bg-white/[0.03] px-3 py-2">
                <div className={`text-[14px] font-bold ${active ? 'text-neon' : 'text-white'}`}>{f.name}</div>
                <div className="text-[11px] text-white/50">
                  {f.id === 'dynamic' ? `Aktuell: ${RESOLVED_NAME[resolved]}${weather ? ` · ${weather}` : ''}` : f.desc}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
        <div>
          <div className="text-[15px] font-semibold text-white">Namen über dem Nebel</div>
          <div className="text-xs text-white/50">Straßen- & Ortsnamen schweben über dem Nebel</div>
        </div>
        <Toggle on={settings.labelsAboveFog} onChange={(v) => update({ labelsAboveFog: v })} label="Namen über dem Nebel" />
      </div>
    </BottomSheet>
  );
}
