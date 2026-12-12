import { useAppStore } from '../../store/useAppStore';
import type { FogStyleId } from '../../types';
import PreviewCard from '../ui/PreviewCard';
import { BottomSheet, Toggle } from '../ui/primitives';

export const FOG_META: { id: FogStyleId; name: string; desc: string }[] = [
  { id: 'none', name: 'Keiner', desc: 'Karte komplett sichtbar' },
  { id: 'plain', name: 'Schlicht', desc: 'Eleganter dunkler Schleier' },
  { id: 'classic', name: 'Klassisch', desc: 'Topografischer Dunst' },
  { id: 'clouds', name: 'Wolken', desc: 'Volumetrische Wolkendecke' },
  { id: 'snow', name: 'Schneefall', desc: 'Winterliche Schneedecke' },
  { id: 'leaves', name: 'Herbstlaub', desc: 'Goldgelb, Kupfer & Rostrot' },
  { id: 'dynamic', name: 'Dynamisch', desc: 'Nach Wetter & Jahreszeit' }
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
        {FOG_META.map((f) => (
          <PreviewCard
            key={f.id}
            preview={`fog:${f.id}`}
            name={f.name}
            desc={f.id === 'dynamic' ? `Aktuell: ${RESOLVED_NAME[resolved]}${weather ? ` · ${weather}` : ''}` : f.desc}
            active={settings.fogStyle === f.id}
            onClick={() => update({ fogStyle: f.id })}
            wide={f.id === 'dynamic'}
          />
        ))}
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
