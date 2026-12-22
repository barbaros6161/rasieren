import { LEVEL_LABEL, LEVELS } from '../../core/engine/levels.ts'
import { formatMult } from '../../core/money/money.ts'
import { OVERFLOW_CHANCES, overflowMult } from './engine.ts'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M22 34h76c0 26-7 41-25 41H47C29 75 22 60 22 34z" fill="#55697b" />
    <path d="M22 34h16c0 26 5 41 17 41h-8C29 75 22 60 22 34z" fill="#7d91a2" />
    <path d="M44 75h32l4 7H40z" fill="#3a4653" />
    <g fill="#c3d8e4">
      <circle cx="28" cy="31" r="10" /><circle cx="92" cy="31" r="10" /><circle cx="60" cy="28" r="15" />
      <rect x="80" y="30" width="13" height="34" rx="6.500" /><rect x="29" y="30" width="11" height="22" rx="5.500" />
    </g>
    <g fill="#f4fafd">
      <circle cx="42" cy="25" r="12" /><circle cx="58" cy="19" r="11" /><circle cx="76" cy="25" r="12" /><circle cx="30" cy="30" r="8" /><circle cx="90" cy="30" r="8" />
      <rect x="28" y="24" width="64" height="13" rx="6" /><rect x="78" y="30" width="12" height="27" rx="6" />
    </g>
    <path d="M17 38h8M17 50h6M17 62h8" stroke="#7fd4f5" strokeWidth="2.500" strokeLinecap="round" />
  </svg>
)

const ROWS = Array.from({ length: Math.max(...LEVELS.map((l) => OVERFLOW_CHANCES[l].length)) }, (_, i) => i)

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Mit jeder Füllung kommt Schaum in die Schale. Hält sie, steigt der Multiplikator. Läuft sie über, ist der Einsatz weg.</li>
      <li>Die Chance der nächsten Füllung steht immer auf dem Knopf. Sie sinkt mit jeder Füllung.</li>
      <li>Nach jeder gehaltenen Füllung kannst du auszahlen. Ist die Schale voll, wird automatisch ausgezahlt.</li>
      <li>Auto: Du legst fest, wie oft je Runde gefüllt wird. Danach wird ausgezahlt.</li>
    </ul>
    <h3>Multiplikator und Chance je Füllung</h3>
    <div className="rollbar">
      <table className="tabelle eng">
        <thead><tr><th>Nr.</th>{LEVELS.map((l) => <th key={l}>{LEVEL_LABEL[l]}</th>)}</tr></thead>
        <tbody>
          {ROWS.map((i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              {LEVELS.map((l) => (
                <td key={l}>{i < OVERFLOW_CHANCES[l].length ? <>{formatMult(overflowMult(l, i + 1))}<span className="leise klein" style={{ display: 'block' }}>{OVERFLOW_CHANCES[l][i]} %</span></> : '–'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </>
)
