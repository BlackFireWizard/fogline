import type { AvatarKind } from '../../types';

/**
 * Stylised "3D" runner avatars rendered as layered SVG with soft gradients and rim light.
 * Returned as strings so they can be used both in React and in MapLibre DOM markers.
 */
export function avatarSvg(kind: AvatarKind, id = 'a'): string {
  const p = `${kind}-${id}`;
  if (kind === 'mia') {
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bg-${p}" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#2A2E3A"/><stop offset="1" stop-color="#0E1016"/></radialGradient>
    <radialGradient id="skin-${p}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#FFD9C2"/><stop offset="0.7" stop-color="#E9A985"/><stop offset="1" stop-color="#C97E5C"/></radialGradient>
    <linearGradient id="hair-${p}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8A4B2A"/><stop offset="1" stop-color="#3B1D10"/></linearGradient>
    <linearGradient id="top-${p}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F472B6"/><stop offset="1" stop-color="#9D174D"/></linearGradient>
  </defs>
  <rect width="120" height="120" fill="url(#bg-${p})"/>
  <path d="M86 40 C104 44 108 66 96 80 C92 70 88 60 84 54 Z" fill="url(#hair-${p})"/>
  <path d="M22 120 C24 92 40 82 60 82 C80 82 96 92 98 120 Z" fill="url(#top-${p})"/>
  <path d="M46 84 L60 98 L74 84" fill="none" stroke="#FFE4F1" stroke-width="3" stroke-linecap="round"/>
  <rect x="52" y="70" width="16" height="16" rx="6" fill="#D99272"/>
  <ellipse cx="60" cy="52" rx="23" ry="26" fill="url(#skin-${p})"/>
  <path d="M36 50 C34 28 50 20 62 21 C78 22 88 32 85 52 C80 40 70 34 58 34 C48 34 40 40 36 50 Z" fill="url(#hair-${p})"/>
  <path d="M37 42 C48 34 72 32 85 42" fill="none" stroke="#C8FF00" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="51" cy="55" rx="3" ry="3.6" fill="#2B1A12"/><ellipse cx="69" cy="55" rx="3" ry="3.6" fill="#2B1A12"/>
  <circle cx="52" cy="54" r="1" fill="#fff"/><circle cx="70" cy="54" r="1" fill="#fff"/>
  <ellipse cx="46" cy="63" rx="4.5" ry="2.6" fill="#F59E9E" opacity="0.55"/><ellipse cx="74" cy="63" rx="4.5" ry="2.6" fill="#F59E9E" opacity="0.55"/>
  <path d="M53 66 Q60 71 67 66" fill="none" stroke="#9A3B2C" stroke-width="2.4" stroke-linecap="round"/>
  <ellipse cx="50" cy="40" rx="10" ry="5" fill="#fff" opacity="0.12"/>
</svg>`;
  }
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bg-${p}" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#2A2E3A"/><stop offset="1" stop-color="#0E1016"/></radialGradient>
    <radialGradient id="skin-${p}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#E8B48F"/><stop offset="0.7" stop-color="#B97A52"/><stop offset="1" stop-color="#8C5634"/></radialGradient>
    <linearGradient id="hair-${p}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2D2A2A"/><stop offset="1" stop-color="#0B0A0A"/></linearGradient>
    <linearGradient id="top-${p}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38BDF8"/><stop offset="1" stop-color="#1E3A8A"/></linearGradient>
  </defs>
  <rect width="120" height="120" fill="url(#bg-${p})"/>
  <path d="M20 120 C22 90 40 80 60 80 C80 80 98 90 100 120 Z" fill="url(#top-${p})"/>
  <path d="M40 92 L80 92" stroke="#C8FF00" stroke-width="4" stroke-linecap="round"/>
  <rect x="51" y="68" width="18" height="17" rx="6" fill="#A36A45"/>
  <ellipse cx="60" cy="50" rx="23" ry="25" fill="url(#skin-${p})"/>
  <path d="M36 46 C34 26 50 18 62 19 C78 20 88 30 84 46 C80 36 72 31 60 31 C48 31 41 37 36 46 Z" fill="url(#hair-${p})"/>
  <path d="M38 34 C46 24 76 22 84 34 L88 38 L36 40 Z" fill="#0B0C10"/>
  <path d="M60 38 L94 38 C96 40 94 43 90 43 L60 43 Z" fill="#111318"/>
  <ellipse cx="51" cy="53" rx="3" ry="3.4" fill="#1A120D"/><ellipse cx="69" cy="53" rx="3" ry="3.4" fill="#1A120D"/>
  <circle cx="52" cy="52" r="1" fill="#fff"/><circle cx="70" cy="52" r="1" fill="#fff"/>
  <path d="M45 46 L55 45" stroke="#1A120D" stroke-width="2.4" stroke-linecap="round"/><path d="M65 45 L75 46" stroke="#1A120D" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M52 64 Q60 69 68 64" fill="none" stroke="#5E2E1C" stroke-width="2.6" stroke-linecap="round"/>
  <ellipse cx="48" cy="36" rx="9" ry="3" fill="#fff" opacity="0.12"/>
</svg>`;
}
