import { LEVEL_LABEL } from '../../core/engine/levels.ts'
import { formatMult } from '../../core/money/money.ts'
import { WHEEL_PARTS, WHEEL_RISKS, WHEEL_SEGMENTS } from './config.ts'

const ART_FILLS = ['#f2c66d', '#3a4653', '#7fd4f5', '#3a4653', '#2f7f9f', '#6d7f8e', '#3a4653', '#7fd4f5', '#3a4653', '#2f7f9f']

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <circle cx="60" cy="48" r="35" fill="#0b0e12" />
    <circle cx="60" cy="48" r="33.500" fill="#a9b7c4" />
    {/* Ein Zehntel des Rads, Mitte oben */}
    {ART_FILLS.map((fill, i) => <path key={i} transform={`rotate(${i * 36} 60 48)`} d="M60 48 50.730 19.470a30 30 0 0 1 18.540 0z" fill={fill} stroke="#141a21" strokeWidth="1.200" />)}
    <circle cx="60" cy="48" r="10.500" fill="#141a21" />
    <circle cx="60" cy="48" r="8" fill="#dfe9f1" />
    <path d="M52 48a8 8 0 0 1 16 0z" fill="#fff" />
    <path d="M52.500 6h15v6L60 25l-7.500-13z" fill="#fff" stroke="#141a21" strokeWidth="1.500" strokeLinejoin="round" />
  </svg>
)

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Du wählst das Risiko und ein Rad mit {WHEEL_SEGMENTS.join(', ').replace(/, (\d+)$/, ' oder $1')} Segmenten.</li>
      <li>Jedes Segment ist gleich wahrscheinlich. Der Zeiger oben zeigt auf dein Ergebnis.</li>
      <li>Der Multiplikator gilt für deinen Einsatz. Bei {formatMult(0)} ist der Einsatz weg.</li>
      <li>Das Segment steht vor dem Drehen fest. Wo genau das Rad darin anhält, ist nur Anzeige.</li>
    </ul>
    <h3>Anzahl der Segmente je Multiplikator</h3>
    {WHEEL_RISKS.map((risk) => (
      <table key={risk} className="tabelle">
        <thead><tr><th>{LEVEL_LABEL[risk]}</th><th>Verteilung</th></tr></thead>
        <tbody>
          {WHEEL_SEGMENTS.map((n) => (
            <tr key={n}>
              <td style={{ verticalAlign: 'top', whiteSpace: 'nowrap' }}>{n} Segmente</td>
              <td>{WHEEL_PARTS[risk][n].map(([mult, count], i) => <span key={mult}>{i > 0 && ' · '}<span style={{ whiteSpace: 'nowrap' }}>{count} mal {formatMult(mult * 100)}</span></span>)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ))}
  </>
)
