import { formatMult } from '../../core/money/money.ts'
import { S1_LINES, S1_PAIR, S1_PAY, S1_SYMBOLS } from './config.ts'
import { GARDEN_SYMBOLS } from './symbols.tsx'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <circle cx="88" cy="24" r="13" fill="#eef4f8" />
    <circle cx="94" cy="20" r="11" fill="#1c3f33" />
    <path d="M0 74c20-9 38-9 60-2s42 6 60-3v21H0z" fill="#0f261d" />
    <path d="M33 78V48" stroke="#4a3a28" strokeWidth="5" />
    <circle cx="33" cy="38" r="21" fill="#2c5c45" />
    <circle cx="24" cy="32" r="5" fill="#e9b83c" />
    <circle cx="40" cy="45" r="5" fill="#7655b8" />
    <circle cx="41" cy="27" r="4.500" fill="#bcd35a" />
    <path d="M74 52h14l2 20H72z" fill="#f2c75c" />
    <path d="M72 50h18l-2-5H74zM70 72h22v4H70z" fill="#5d7268" />
    <path d="M81 56c3 4 3 7 0 10-3-3-3-6 0-10z" fill="#ec8f3a" />
  </svg>
)

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>3 Walzen, 3 Reihen, 5 Linien: drei waagerecht, zwei diagonal.</li>
      <li>Drei gleiche Symbole auf einer Linie gewinnen. Mehrere Linien werden addiert.</li>
      <li>Zwei Laternen auf den ersten beiden Feldern einer Linie zahlen {formatMult(S1_PAIR * 100)}.</li>
      <li>Alle Werte sind Vielfache des Gesamteinsatzes. Kein Wild, keine Freispiele, höchstens 500×.</li>
      <li>40,3 % der Runden zahlen etwas aus, 26,1 % mehr als den Einsatz.</li>
    </ul>
    <ul className="gewinnplan">
      {S1_SYMBOLS.map((name, i) => {
        const Symbol = GARDEN_SYMBOLS[i]!
        return <li key={name}><Symbol /><span>{name}</span><b className="num">{formatMult(S1_PAY[i]! * 100)}</b></li>
      })}
    </ul>
    <Lines reels={3} lines={S1_LINES} />
  </>
)

/** Kleine Schaubilder der Gewinnlinien */
export const Lines = ({ reels, lines }: { reels: number; lines: readonly (readonly number[])[] }) => (
  <ol className="linienplan">
    {lines.map((rows, i) => (
      <li key={i}>
        <svg viewBox={`0 0 ${reels * 10} 30`} role="img" aria-label={`Linie ${i + 1}`}>
          {rows.flatMap((row, r) => [0, 1, 2].map((y) => <rect key={`${r}-${y}`} x={r * 10 + 1} y={y * 10 + 1} width="8" height="8" rx="1" fill={row === y ? '#7fd4f5' : '#2b3641'} />))}
        </svg>
      </li>
    ))}
  </ol>
)
