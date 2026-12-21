import type { ReactNode } from 'react'

/** Eigener Symbolsatz: 24er Raster, 1,8 px Strich, eine schräge Kante als gemeinsames Merkmal */
const PATHS = {
  lobby: <path d="M4 11.5 12 4l8 7.5V20h-5.5v-5h-5v5H4z" />,
  originals: <><path d="M4 4h11l5 5v11H4z" /><path d="M8.5 8.5v.01M15 15v.01M12 12v.01" strokeWidth="2.6" /></>,
  slots: <><path d="M3.5 5h13.5l3.5 3.5V19h-17z" /><path d="M9.3 5v14M14.9 5v14" /></>,
  wallet: <><path d="M3.5 7h14l3 3v9h-17z" /><path d="M3.5 7 14 3.5V7M20.5 12.5h-5v3.5h5" /></>,
  more: <path d="M4 7h16M4 12h16M4 17h11" />,
  history: <><path d="M12 7.5V12l3.2 2" /><path d="M4.6 14.5A8 8 0 1 0 5 8.2L3.5 10M3.5 5.5V10H8" /></>,
  shield: <><path d="M12 3.5 5 6v5.5c0 4.2 2.8 7.2 7 9 4.2-1.8 7-4.8 7-9V6z" /><path d="m9 12 2.2 2.2L15.2 10" /></>,
  settings: <><path d="M4 7h9M18 7h2M4 17h2M11 17h9" /><path d="m13 4.5 5 0v5h-5zM6 14.5h5v5H6z" /></>,
  info: <><path d="M12 11v5.5M12 7.6v.01" strokeWidth="2.2" /><circle cx="12" cy="12" r="8.5" /></>,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  star: <path d="m12 4 2.4 5.2 5.6.7-4.1 3.9 1 5.6L12 16.7l-4.9 2.7 1-5.6L4 9.9l5.6-.7z" />,
  search: <><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.5 15.5 5 5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="m5 12.5 4.8 4.8L19.5 7" />,
  back: <path d="m14.5 5-7 7 7 7" />,
  next: <path d="m9.5 5 7 7-7 7" />,
  sound: <><path d="M4 9.5h3.5L12 5.5v13l-4.500-4H4z" /><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" /><path d="m16 9.500 5 5M21 9.500l-5 5" /></>,
  turbo: <path d="M13.500 3 5 13.500h5.500L9.500 21 19 10h-6z" />,
  copy: <><path d="M8.500 8.500h8l3 3v8h-11z" /><path d="M15.500 8.500v-4h-11v11h4" /></>,
  share: <><path d="M12 15V4M8 7.500 12 3.500l4 4" /><path d="M6 11.500H4.500v8.500h15v-8.500H18" /></>,
  dice: <><path d="M4.500 4.500h11l4 4v11h-15z" /><path d="M8.500 8.500v.01M15.500 15.500v.01M12 12v.01" strokeWidth="2.600" /></>,
  undo: <path d="M8.500 5 4 9.500 8.500 14M4 9.500h9.500a5.500 5.500 0 0 1 0 11H9" />,
  trash: <path d="M4.500 7h15M9 7V4h6v3M6.500 7l1 13h9l1-13M10.300 11v5.500M13.700 11v5.500" />,
} satisfies Record<string, ReactNode>
export type IconName = keyof typeof PATHS

export function Icon({ name, size = 24, filled = false }: { name: IconName; size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  )
}

/** Aufgeklapptes Rasiermesser: Griff und Klinge bilden ein kleines r */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="logo-klinge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7d8e9d" />
          <stop offset="0.45" stopColor="#dfe9f1" />
          <stop offset="0.7" stopColor="#7fd4f5" />
          <stop offset="1" stopColor="#c9f0ff" />
        </linearGradient>
      </defs>
      <path d="M12 21c0-3 2.200-5 5-5s5.200 2 5.200 5l1.300 31c.1 3-2.200 5.500-5.800 5.500S11.600 55 11.800 52z" fill="#45525f" />
      <path d="M14.800 26c.2 8 .2 16-.2 25" stroke="#6d7c8a" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M17 13.500C24 9 38 6.500 56 8l2.500 3.500L55 27c-11-.5-20 .2-28 3.500-4.500-.8-8.500-4-10-9.500z" fill="url(#logo-klinge)" />
      <path d="M55 27c-11-.5-20 .2-28 3.500" stroke="#fff" strokeWidth="1.400" fill="none" opacity="0.9" />
      <circle cx="17.500" cy="21" r="3.300" fill="#0b0e12" stroke="#a9b7c4" strokeWidth="1.600" />
    </svg>
  )
}

/** Münze des Hauses */
export function CoinMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="#2f7f9f" />
      <circle cx="10" cy="10" r="7.200" fill="#7fd4f5" />
      <path d="M5.500 12.800 13.800 4.900l1.300 2.200-7.300 7.300z" fill="#0b0e12" />
    </svg>
  )
}
