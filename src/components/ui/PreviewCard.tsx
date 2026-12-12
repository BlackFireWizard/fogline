import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useMemo } from 'react';
import { getPreview, type PreviewKey } from '../../lib/previews';

/** Selectable card with a rendered mini-city preview, used by the style, fog and heat sheets. */
export default function PreviewCard({
  preview,
  name,
  desc,
  active,
  onClick,
  wide = false
}: {
  preview: PreviewKey;
  name: string;
  desc: string;
  active: boolean;
  onClick: () => void;
  wide?: boolean;
}) {
  const src = useMemo(() => getPreview(preview), [preview]);
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      aria-pressed={active}
      className={`group relative overflow-hidden rounded-[20px] text-left transition ${wide ? 'col-span-2' : ''} ${
        active ? 'ring-2 ring-neon shadow-[0_0_24px_rgba(200,255,0,0.25)]' : 'ring-1 ring-white/10'
      }`}
    >
      <div className={`relative w-full ${wide ? 'aspect-[16/7]' : 'aspect-[16/11]'}`}>
        <img src={src} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
        {active && (
          <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-neon text-ink shadow-neon">
            <Check size={14} strokeWidth={3} />
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 px-3 pb-2.5">
          <div className={`headline text-[15px] leading-none ${active ? 'text-neon' : 'text-white'}`}>{name}</div>
          <div className="mt-1 line-clamp-1 text-[10.5px] font-medium text-white/65">{desc}</div>
        </div>
      </div>
    </motion.button>
  );
}
