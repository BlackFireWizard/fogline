import { useAppStore } from '../../store/useAppStore';
import type { HeatMode } from '../../types';
import PreviewCard from '../ui/PreviewCard';
import { BottomSheet } from '../ui/primitives';

export const HEAT_META: { id: HeatMode; name: string; desc: string }[] = [
  { id: 'none', name: 'Keine', desc: 'Keine Visualisierung' },
  { id: 'heat', name: 'Wärmekarte', desc: 'Leuchtende Strecken' },
  { id: 'skyline', name: 'Skyline', desc: 'Jeder Besuch ein Stockwerk' },
  { id: 'thermal', name: 'Wärmebild', desc: 'Violett bis Weißglut' }
];

export default function HeatSheet() {
  const open = useAppStore((s) => s.sheet === 'heat');
  const setSheet = useAppStore((s) => s.setSheet);
  const mode = useAppStore((s) => s.settings.heatMode);
  const update = useAppStore((s) => s.updateSettings);
  const count = useAppStore((s) => s.activities.length);
  return (
    <BottomSheet open={open} onClose={() => setSheet(null)} title="Wärmekarte der Läufe" subtitle={`${count} Aktivitäten fließen in die Visualisierung ein`}>
      <div className="grid grid-cols-2 gap-3">
        {HEAT_META.map((h) => (
          <PreviewCard key={h.id} preview={`heat:${h.id}`} name={h.name} desc={h.desc} active={mode === h.id} onClick={() => update({ heatMode: h.id })} />
        ))}
      </div>
    </BottomSheet>
  );
}
