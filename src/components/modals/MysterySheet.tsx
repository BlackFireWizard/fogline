import { Gift, Trash2 } from 'lucide-react';
import { controller } from '../../services/sessionController';
import { useAppStore } from '../../store/useAppStore';
import { BottomSheet } from '../ui/primitives';
import { MysteryArrow } from '../map/TrackingHUD';

export function MysteryGenerator({ onDone }: { onDone?: () => void }) {
  const mystery = useAppStore((s) => s.mystery);
  return (
    <div>
      {mystery ? (
        <div className="space-y-3">
          <MysteryArrow />
          <p className="text-sm text-white/60">Folge dem Pfeil durch den Nebel. Bei Ankunft (≤ 40 m) gibt’s +250 Bonus-XP.</p>
          <button onClick={() => controller.clearMystery()} className="btn-ghost flex w-full items-center justify-center gap-2 py-3 text-sm">
            <Trash2 size={16} /> Ziel verwerfen
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          {[1, 2, 4].map((km) => (
            <button
              key={km}
              onClick={() => {
                controller.generateMystery(km);
                onDone?.();
              }}
              className="flex flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/5 py-4 transition active:scale-95 hover:border-neon"
            >
              <Gift size={22} className="text-neon" />
              <span className="headline text-xl text-white">{km} km</span>
              <span className="text-[10px] text-white/45">Radius</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MysterySheet() {
  const open = useAppStore((s) => s.sheet === 'mystery');
  const setSheet = useAppStore((s) => s.setSheet);
  return (
    <BottomSheet open={open} onClose={() => setSheet(null)} title="Mystery Drop" subtitle="Ein geheimes Ziel irgendwo im unentdeckten Nebel">
      <MysteryGenerator onDone={() => setSheet(null)} />
    </BottomSheet>
  );
}
