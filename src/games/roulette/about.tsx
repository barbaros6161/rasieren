import { BRAND } from '../../config/brand.ts'
import { LIMITS } from '../../config/limits.ts'
import { E4, formatAmount, formatMult, toInput } from '../../core/money/money.ts'
import { ROULETTE_BETS } from './engine.ts'

const at = (r: number, degrees: number): string => `${(r * Math.sin((degrees * Math.PI) / 180)).toFixed(2)} ${(-r * Math.cos((degrees * Math.PI) / 180)).toFixed(2)}`

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <g transform="translate(60 45)">
      <circle r="37" fill="#a9b7c4" />
      <circle r="34" fill="#0b0e12" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30})`} d={`M${at(30, -15)}A30 30 0 0 1 ${at(30, 15)}L0 0z`} fill={i === 0 ? '#26805f' : i % 2 ? '#bf434d' : '#2f3b47'} />)}
      {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30 + 15})`} d="M0-13v-17" stroke="#dfe9f1" strokeWidth="1.200" />)}
      <circle r="14" fill="#dfe9f1" />
      <path d="M-14 0a14 14 0 0 1 28 0z" fill="#fff" />
      <path d="M-2-9h4l1.500 7H9v4H3.500L2 9h-4l-1.500-7H-9v-4h5.500z" fill="#2f7f9f" />
      <circle cx="13" cy="-22" r="5" fill="#fff" stroke="#0b0e12" strokeWidth="1.500" />
    </g>
  </svg>
)

const ROWS: [label: string, example: string][] = [
  ['Eine Zahl', 'n17'],
  ['Zwei Zahlen (Split)', 'split:17-18'],
  ['Drei Zahlen (Reihe, 0/1/2, 0/2/3)', 'reihe:16'],
  ['Vier Zahlen (Ecke, 0/1/2/3)', 'ecke:16'],
  ['Sechs Zahlen (Doppelreihe)', 'doppel:16'],
  ['Dutzend, Kolonne', 'dutzend:1'],
  ['Rot/Schwarz, Gerade/Ungerade, untere/obere Hälfte', 'rot'],
]

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Das Rad hat 37 Fächer: 1 bis 36 und eine Null.</li>
      <li>Wähle einen Chip und tippe auf die Felder. Mehrere Wetten pro Runde sind erlaubt, zusammen mindestens {formatAmount(LIMITS.minStake)} {BRAND.coinCode}.</li>
      <li>Für Split, Reihe, Ecke und Doppelreihe schaltest du über dem Tableau die Wettart um. Mit der Maus kannst du auch direkt auf Kanten und Ecken klicken.</li>
      <li>Fällt die Null, verlieren alle Wetten, die sie nicht enthalten.</li>
      <li>Deine Chips bleiben nach der Runde liegen. „Wiederholen“ legt die Wetten der letzten Runde noch einmal.</li>
      <li>Am PC wählen die Tasten 1 bis 6 den Chip.</li>
    </ul>
    <table className="tabelle">
      <thead><tr><th>Wette</th><th>Chance</th><th>Auszahlung</th></tr></thead>
      <tbody>
        {ROWS.map(([label, key]) => {
          const bet = ROULETTE_BETS.get(key)!
          return <tr key={key}><td>{label}</td><td>{toInput(Math.round((bet.numbers.length / 37) * 10_000))}{'\u00a0'}%</td><td>{formatMult(bet.pays * E4)}</td></tr>
        })}
      </tbody>
    </table>
  </>
)
