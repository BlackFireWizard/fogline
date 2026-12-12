import { CalendarDays, Gauge, Landmark, Sun } from 'lucide-react';
import type { BadgeDef } from '../../lib/gamification';

export function BadgeIcon({ icon, size = 26 }: { icon: BadgeDef['icon']; size?: number }) {
  switch (icon) {
    case 'gauge':
      return <Gauge size={size} strokeWidth={2.4} />;
    case 'sun':
      return <Sun size={size} strokeWidth={2.4} />;
    case 'calendar':
      return <CalendarDays size={size} strokeWidth={2.4} />;
    case 'landmark':
      return <Landmark size={size} strokeWidth={2.4} />;
    case 'five':
      return <span className="headline" style={{ fontSize: size * 0.85 }}>5K</span>;
  }
}
