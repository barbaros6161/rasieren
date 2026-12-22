import type { Hand } from './engine.ts'

/** Eine Scherenhälfte, senkrecht gezeichnet, Drehpunkt im Ursprung */
const Half = ({ turn, blade, edge, ring }: { turn: 1 | -1; blade: string; edge: string; ring: string }) => (
  <g transform={`translate(31 32) scale(${turn} 1) rotate(19)`}>
    <path d="M.5-32 5.200-3 3.500 7h-7L-4.600-3z" fill={blade} />
    <path d="M.5-32-4.600-3-3.500 7h1.500L1-6z" fill={edge} />
    <path d="M0 3c0 6-2 7-4 11" stroke={ring} strokeWidth="6.500" fill="none" />
    <circle cx="-5" cy="20.500" r="7" stroke={ring} strokeWidth="5" fill="none" />
  </g>
)

/** Barbierschere mit Fingerauflage */
const Scissors = () => (
  <>
    <path d="M51 56c4 .5 5 3.500 9.500 2" stroke="#7f93a4" strokeWidth="4.500" strokeLinecap="round" fill="none" />
    <Half turn={1} blade="#8d9dab" edge="#c3d0db" ring="#5c7284" />
    <Half turn={-1} blade="#c9d6e0" edge="#fff" ring="#7f93a4" />
    <circle cx="31" cy="32" r="3.400" fill="#0b0e12" />
    <circle cx="31" cy="32" r="2.100" fill="#7fd4f5" />
  </>
)

/** Wetzstein aus zwei Lagen, oben mit Schleifspuren */
const Whetstone = () => (
  <>
    <path d="M3 34v9l18 11v-9z" fill="#94683f" />
    <path d="M21 45v9l40-22v-9z" fill="#bd8d58" />
    <path d="M3 43v7l18 11v-7z" fill="#46545f" />
    <path d="M21 54v7l40-22v-7z" fill="#647888" />
    <path d="M3 34 43 12l18 11-40 22z" fill="#e6c193" />
    <path d="M3 34 43 12l2.500 1.500L5.500 35.500z" fill="#f7dfbd" />
    <path d="m17 33.500 19-10.500M25 36l22-12M40 20.500l3.500-2" stroke="#b98a58" strokeWidth="2.200" strokeLinecap="round" />
  </>
)

/** Klingenpapier: gefaltete Hülle mit aufgedruckter Klinge */
const BladePaper = () => (
  <g transform="rotate(-7 32 32)">
    <path d="M11 6h32l11 11v41H11z" fill="#f3f6ef" />
    <path d="M43 6v11h11z" fill="#b3c1bd" />
    <path d="M11 6h6v52h-6z" fill="#d3dcd6" />
    <path d="M11 58 32 44l22 14z" fill="#dde5df" />
    <path d="M11 58 32 44l22 14" stroke="#b3c1bd" strokeWidth="1.500" fill="none" />
    <path d="M24 18h22v3.500h3.500v13H46V38H24v-3.500h-3.500v-13H24z" fill="#2f7f9f" />
    <path d="M26 28h18" stroke="#f3f6ef" strokeWidth="2.600" strokeLinecap="round" />
    <circle cx="35" cy="28" r="3.200" fill="#f3f6ef" />
  </g>
)

const HANDS = [Scissors, Whetstone, BladePaper] as const

/** Symbol einer Hand ohne Rahmen, 64er Raster */
export function HandShape({ hand }: { hand: Hand }) {
  const Shape = HANDS[hand]
  return <Shape />
}

export const HandIcon = ({ hand }: { hand: Hand }) => (
  <svg viewBox="0 0 64 64" aria-hidden="true"><HandShape hand={hand} /></svg>
)

/** Geschlossenes Etui: Hand noch verdeckt */
export const CaseIcon = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M11 5h33l9 9v41l-5 5H16l-5-5z" fill="#2f4250" />
    <path d="M15.500 30v23.500l2.500 2.500h28l2.500-2.500V30" stroke="#7d95a8" strokeWidth="1.400" strokeDasharray="3 2.500" fill="none" />
    <path d="M11 5h33l9 9v17L32 42 11 31z" fill="#4a6375" />
    <path d="M11 5h33l9 9H11z" fill="#5f7b90" />
    <path d="M11 31 32 42l21-11v3L32 45 11 34z" fill="#1d2a34" />
    <circle cx="32" cy="32.500" r="4.600" fill="#0b0e12" />
    <circle cx="32" cy="32.500" r="3" fill="#7fd4f5" />
  </svg>
)
