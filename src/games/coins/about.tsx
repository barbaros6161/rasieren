import { formatMult } from '../../core/money/money.ts'
import { coinsMult } from './engine.ts'
import { Face } from './faces.tsx'

const COUNTS = Array.from({ length: 10 }, (_, i) => i + 1)

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M16 63C9 52 9 38 16 27M104 27c7 11 7 25 0 36" fill="none" stroke="#dfe9f1" strokeWidth="3" strokeLinecap="round" opacity="0.4" />
    <g transform="translate(57 9) scale(0.45)"><Face side="griff" /></g>
    <circle cx="44" cy="55" r="28.500" fill="#211e17" />
    <g transform="translate(18 29) scale(0.52)"><Face side="klinge" /></g>
  </svg>
)

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Du wirfst 1 bis 10 Münzen und wählst eine Seite: Klinge oder Griff. Beide fallen gleich oft.</li>
      <li>Du legst fest, wie viele Münzen mindestens deine Seite zeigen müssen. Mehr sind immer erlaubt.</li>
      <li>Je unwahrscheinlicher das Ziel, desto höher der Multiplikator.</li>
      <li>Kombinationen unter {formatMult(10_100)} sind gesperrt.</li>
      <li>Der Wurf steht vor dem Flug fest, die Animation folgt ihm.</li>
    </ul>
    <h3>Multiplikator nach Mindestzahl</h3>
    <div className="rollbar">
      <table className="tabelle">
        <thead><tr><th scope="col">Münzen</th>{COUNTS.map((k) => <th key={k} scope="col">ab {k}</th>)}</tr></thead>
        <tbody>
          {COUNTS.map((n) => (
            <tr key={n}>
              <th scope="row">{n}</th>
              {COUNTS.map((k) => {
                const mult = coinsMult(n, k)
                return <td key={k}>{mult !== null ? formatMult(mult) : k <= n ? 'gesperrt' : ''}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </>
)
