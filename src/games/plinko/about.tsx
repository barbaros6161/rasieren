import { LEVEL_LABEL, LEVELS } from '../../core/engine/levels.ts'
import { formatMult } from '../../core/money/money.ts'
import { PLINKO_ROWS, PLINKO_TABLE } from './config.ts'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    {[0, 1, 2, 3].flatMap((r) => Array.from({ length: r + 3 }, (_, i) => <circle key={`${r}-${i}`} cx={60 + (i - (r + 2) / 2) * 15} cy={16 + r * 14} r="2.600" fill="#a9b7c4" />))}
    {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${24 + i * 15} 69h9l3 3v9h-12z`} fill={['#7fd4f5', '#4f94b0', '#3a4653', '#4f94b0', '#7fd4f5'][i]} />)}
    <circle cx="67.500" cy="37" r="5.500" fill="#fff" />
    <path d="M60 8c3 6 6 12 6 21" stroke="#fff" strokeWidth="1.500" strokeDasharray="2 4" fill="none" opacity="0.6" />
  </svg>
)

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Die Kugel fällt durch 8, 12 oder 16 Reihen. In jeder Reihe geht es mit je 50 % nach links oder rechts.</li>
      <li>Das Fach bestimmt den Multiplikator. Außen ist er hoch und selten, in der Mitte klein und häufig.</li>
      <li>Jede Kugel ist eine eigene Runde. Bis zu 20 Kugeln fallen gleichzeitig.</li>
      <li>Der Weg steht vor dem Fall fest, die Animation folgt ihm.</li>
    </ul>
    <h3>Multiplikatoren von der Mitte nach außen</h3>
    {PLINKO_ROWS.map((rows) => (
      <div key={rows} className="rollbar">
        <table className="tabelle eng">
          <thead><tr><th scope="col">{rows} Reihen</th>{LEVELS.map((l) => <th key={l} scope="col">{LEVEL_LABEL[l]}</th>)}</tr></thead>
          <tbody>
            {PLINKO_TABLE[rows].leicht.map((_, i) => (
              <tr key={i}><td>{i === 0 ? 'Mitte' : `Fach ${i}`}</td>{LEVELS.map((l) => <td key={l}>{formatMult(PLINKO_TABLE[rows][l][i]! * 100)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    ))}
  </>
)
