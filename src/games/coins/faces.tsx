import type { CoinSide } from './engine.ts'

export const SIDE_LABEL: Record<CoinSide, string> = { klinge: 'Klinge', griff: 'Griff' }

const METAL = {
  klinge: { rim: '#8597a6', notch: '#4d5b68', field: '#a9b9c6', light: '#d3dfe8' },
  griff: { rim: '#a8713f', notch: '#5f3c1e', field: '#c08a52', light: '#dcae78' },
}

/** Eine Münzseite im 100er Raster: Stahl mit Klinge oder Bronze mit Rasiermessergriff */
export function Face({ side }: { side: CoinSide }) {
  const m = METAL[side]
  return (
    <>
      <circle cx="50" cy="50" r="50" fill={m.notch} />
      <circle cx="50" cy="50" r="48" fill={m.rim} />
      <circle cx="50" cy="50" r="43.500" fill="none" stroke={m.notch} strokeWidth="3.500" strokeDasharray="2.300 3.394" />
      <circle cx="50" cy="50" r="39" fill={m.field} />
      <path d="M22.400 77.600A39 39 0 0 1 77.600 22.400z" fill={m.light} />
      <path d="M12.500 41A38.500 38.500 0 0 1 41 12.500" fill="none" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" opacity="0.75" />
      {side === 'klinge' ? (
        <g transform="rotate(-24 50 50)">
          <path d="M26 34.500h48V40h6v20h-6v5.500H26V60h-6V40h6z" fill="#33414e" />
          <path d="M26 34.500h48V39H26zM26 61h48v4.500H26z" fill="#7fd4f5" />
          <path d="M26 34.500h48v1.500H26zM26 64h48v1.500H26z" fill="#fff" />
          <path d="M34 50h32" stroke="#d3dfe8" strokeWidth="3.600" />
          <circle cx="32.500" cy="50" r="4.600" fill="#d3dfe8" />
          <circle cx="50" cy="50" r="5.200" fill="#d3dfe8" />
          <circle cx="67.500" cy="50" r="4.600" fill="#d3dfe8" />
        </g>
      ) : (
        <g transform="rotate(-34 50 50)">
          <path d="M14 51c0-5 4-8 10-9.500 17-4 39-3.500 53 2.500 6 2.600 10.500 7 10.500 11 0 4.500-5 6-10 4-13-5-31-5.500-46-2C22 59.200 14 57 14 51z" fill="#38210f" />
          <path d="M21 46.500c15-4.500 39-4.500 54 .8" fill="none" stroke="#9a673a" strokeWidth="2.200" strokeLinecap="round" />
          <path d="M31 52.500c12-2.300 24-2.200 36 .3" fill="none" stroke="#1d1006" strokeWidth="2.600" strokeLinecap="round" />
          <circle cx="22.500" cy="52" r="3" fill="#f7dfb4" />
          <circle cx="78.500" cy="54" r="3" fill="#f7dfb4" />
        </g>
      )}
    </>
  )
}
