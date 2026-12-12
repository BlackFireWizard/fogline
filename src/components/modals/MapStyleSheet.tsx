import { MAP_STYLE_META } from '../map/mapStyles';
import { useAppStore } from '../../store/useAppStore';
import PreviewCard from '../ui/PreviewCard';
import { BottomSheet } from '../ui/primitives';

export default function MapStyleSheet() {
  const open = useAppStore((s) => s.sheet === 'mapStyle');
  const setSheet = useAppStore((s) => s.setSheet);
  const current = useAppStore((s) => s.settings.mapStyle);
  const update = useAppStore((s) => s.updateSettings);
  return (
    <BottomSheet open={open} onClose={() => setSheet(null)} title="Kartenstil" subtitle="Wähle die Optik deiner Stadt">
      <div className="grid grid-cols-2 gap-3 pb-2 pt-1">
        {MAP_STYLE_META.map((m, i) => (
          <PreviewCard
            key={m.id}
            preview={`map:${m.id}`}
            name={m.name}
            desc={m.desc}
            active={current === m.id}
            onClick={() => update({ mapStyle: m.id })}
            wide={i === 0}
          />
        ))}
      </div>
    </BottomSheet>
  );
}
