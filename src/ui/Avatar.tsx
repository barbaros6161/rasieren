import type { ReactNode } from 'react'

/** Zwölf eigene Barbershop-Motive */
export const AVATARS: { name: string; bg: string; art: ReactNode }[] = [
  { name: 'Pinsel', bg: '#23465a', art: <><path d="M15 7c1-3 9-3 10 0l1.500 11h-13z" fill="#f1f6fa" /><path d="M14 18h12l-1 4H15z" fill="#a9b7c4" /><path d="M16 22h8l1 9c0 2-10 2-10 0z" fill="#7fd4f5" /></> },
  { name: 'Klinge', bg: '#2b3641', art: <path d="M7 14h26v3.500c-2 0-2 5 0 5V26H7v-3.500c2 0 2-5 0-5zM16 20h8" fill="#dfe9f1" stroke="#0b0e12" strokeWidth="2" /> },
  { name: 'Schere', bg: '#1f4a44', art: <><path d="M13 8 25 26M27 8 15 26" stroke="#dfe9f1" strokeWidth="3" strokeLinecap="round" /><circle cx="13" cy="29" r="3.500" fill="none" stroke="#5fe0a8" strokeWidth="2.500" /><circle cx="27" cy="29" r="3.500" fill="none" stroke="#5fe0a8" strokeWidth="2.500" /></> },
  { name: 'Schnurrbart', bg: '#5a3d23', art: <path d="M20 17c-3-3-7-2-8 1-1 4-5 4-7 2 1 6 11 8 15 2 4 6 14 4 15-2-2 2-6 2-7-2-1-3-5-4-8-1z" fill="#f5c76b" /> },
  { name: 'Kamm', bg: '#3a2f52', art: <path d="M7 13h26v6H7zM8 19v9M12 19v9M16 19v9M20 19v9M24 19v9M28 19v9M32 19v9" fill="#c9b6f5" stroke="#c9b6f5" strokeWidth="2" /> },
  { name: 'Salonschild', bg: '#2b3641', art: <><path d="M14 9h12v22H14z" fill="#f1f6fa" /><path d="m14 15 12-5v5l-12 5zM14 25l12-5v5l-12 5z" fill="#7fd4f5" /><path d="M12 6h16v4H12zM12 30h16v4H12z" fill="#6d7c8a" /></> },
  { name: 'Schaum', bg: '#23465a', art: <><path d="M9 20h22c0 8-4 12-11 12S9 28 9 20z" fill="#6d7c8a" /><path d="M9 20c-1-5 4-7 6-5 1-6 10-6 11 0 4-2 7 2 5 5z" fill="#fff" /></> },
  { name: 'Flakon', bg: '#5b2f36', art: <><path d="M17 6h6v5h-6z" fill="#a9b7c4" /><path d="M13 14c0-2 3-3 7-3s7 1 7 3v17H13z" fill="#ff8a80" /><path d="M13 20h14v6H13z" fill="#fff3f1" /></> },
  { name: 'Föhn', bg: '#4b4a22', art: <><path d="M7 11h18c5 0 8 3 8 6s-3 6-8 6H7z" fill="#f5c76b" /><path d="m19 23 7 0-2 10h-6z" fill="#8a7336" /></> },
  { name: 'Handtuch', bg: '#1f4a44', art: <><path d="M11 9h18v23H11z" fill="#e8eef4" /><path d="M11 24h18v4H11z" fill="#5fe0a8" /><path d="M9 7h22v4H9z" fill="#6d7c8a" /></> },
  { name: 'Spiegel', bg: '#3a2f52', art: <><circle cx="20" cy="16" r="10" fill="#c9f0ff" stroke="#a9b7c4" strokeWidth="2.500" /><path d="M18 26h4v8h-4z" fill="#a9b7c4" /><path d="m15 18 6-7" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" /></> },
  { name: 'Seife', bg: '#5a3d23', art: <><path d="M8 18c0-2 2-4 4-4h16c2 0 4 2 4 4v7c0 2-2 4-4 4H12c-2 0-4-2-4-4z" fill="#ffe1ad" /><circle cx="14" cy="10" r="3" fill="none" stroke="#fff" strokeWidth="1.500" /><circle cx="23" cy="8" r="2" fill="none" stroke="#fff" strokeWidth="1.500" /></> },
]

export function Avatar({ index, size = 40 }: { index: number; size?: number }) {
  const a = AVATARS[index] ?? AVATARS[0]!
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{ borderRadius: 4 }}>
      <path d="M0 0h31l9 9v31H0z" fill={a.bg} />
      {a.art}
    </svg>
  )
}
