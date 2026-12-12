import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, CloudFog, Flame, Map as MapIcon, MapPin, Tag, Users } from 'lucide-react';
import { MAP_STYLE_META } from '../map/mapStyles';
import { useAppStore } from '../../store/useAppStore';
import { CheckRow } from '../ui/primitives';
import { FOG_META } from './FogSheet';
import { HEAT_META } from './HeatSheet';

export default function LayerPopover() {
  const open = useAppStore((s) => s.sheet === 'layers');
  const settings = useAppStore((s) => s.settings);
  const update = useAppStore((s) => s.updateSettings);
  const setSheet = useAppStore((s) => s.setSheet);

  const rows = [
    { id: 'mapStyle' as const, icon: <MapIcon size={18} />, label: 'Kartenstil', value: MAP_STYLE_META.find((m) => m.id === settings.mapStyle)?.name ?? '' },
    { id: 'fog' as const, icon: <CloudFog size={18} />, label: 'Nebel', value: FOG_META.find((f) => f.id === settings.fogStyle)?.name ?? '' },
    { id: 'heat' as const, icon: <Flame size={18} />, label: 'Wärmekarte der Läufe', value: HEAT_META.find((h) => h.id === settings.heatMode)?.name ?? '' }
  ];

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="absolute inset-0 z-30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheet(null)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 20 }}
            transition={{ type: 'spring', damping: 24, stiffness: 340 }}
            style={{ transformOrigin: 'bottom right' }}
            className="glass absolute bottom-[184px] right-4 z-40 w-[290px] rounded-[24px] p-2 shadow-card"
          >
            {rows.map((r) => (
              <button
                key={r.id}
                onClick={() => setSheet(r.id)}
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-white/5"
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/5 text-neon">{r.icon}</span>
                <span className="flex-1">
                  <span className="block text-[15px] font-semibold text-white">{r.label}</span>
                  <span className="block text-xs text-white/50">{r.value}</span>
                </span>
                <ChevronRight size={18} className="text-white/40" />
              </button>
            ))}
            <div className="mx-3 my-1.5 h-px bg-white/10" />
            <CheckRow icon={<Tag size={18} />} label="Ortsnamen" on={settings.showPlaceNames} onClick={() => update({ showPlaceNames: !settings.showPlaceNames })} />
            <CheckRow icon={<MapPin size={18} />} label="Wahrzeichen" on={settings.showLandmarks} onClick={() => update({ showLandmarks: !settings.showLandmarks })} />
            <CheckRow icon={<Users size={18} />} label="Freunde live" on={settings.showFriends} onClick={() => update({ showFriends: !settings.showFriends })} />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
