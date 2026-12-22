/** Alles, was die Marke ausmacht, an einer Stelle. */
export const BRAND = {
  name: 'rasieren',
  claim: 'Scharf gespielt. Nur mit Spielgeld.',
  coinName: 'Klingen',
  coinCode: 'KLG',
  /** Startguthaben in Hundertsteln */
  startBalance: 100_000,
  /** Farbwelt „Stahl und Eisblau“. Jede Farbe steht im CSS als Variable gleichen Namens bereit, etwa var(--akzent). */
  colors: {
    grund: '#0b0e12',
    flaeche: '#141a21',
    karte: '#1d252e',
    'karte-hell': '#283340',
    linie: '#2b3641',
    text: '#e8eef4',
    'text-leise': '#9aa8b6',
    akzent: '#7fd4f5',
    'akzent-tief': '#2f7f9f',
    'auf-akzent': '#0b0e12',
    gewinn: '#5fe0a8',
    verlust: '#ff8a80',
    warnung: '#f5c76b',
    'stahl-1': '#a9b7c4',
    'stahl-2': '#6d7c8a',
    'stahl-3': '#3a4653',
  },
} as const

/** Zahl der Avatare in ui/Avatar.tsx */
export const AVATAR_COUNT = 12
