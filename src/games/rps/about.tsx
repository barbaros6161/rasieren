import { formatMult } from '../../core/money/money.ts'
import { RPS_MAX_WINS, rpsMult } from './engine.ts'
import { HandShape } from './symbols.tsx'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <g transform="translate(12 38) scale(.68)"><HandShape hand={1} /></g>
    <g transform="translate(66 36) scale(.68)"><HandShape hand={2} /></g>
    <g transform="translate(33 5) scale(.84)"><HandShape hand={0} /></g>
  </svg>
)

const HALF = RPS_MAX_WINS / 2

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Schere schlägt Papier, Papier schlägt Stein, Stein schlägt Schere. Dein Gegner zieht jede Hand gleich oft.</li>
      <li>Jeder Sieg verdoppelt den Multiplikator. Ein Unentschieden ändert nichts, du spielst einfach weiter.</li>
      <li>Eine Niederlage beendet die Runde, und der Einsatz ist weg.</li>
      <li>Ab dem ersten Sieg kannst du jederzeit auszahlen. Nach {RPS_MAX_WINS} Siegen wird automatisch ausgezahlt.</li>
      <li>Auto: Du legst eine Handfolge und die Zahl der Siege fest. Die Folge beginnt nach dem letzten Eintrag von vorn, auch ein Unentschieden verbraucht einen Eintrag.</li>
    </ul>
    <table className="tabelle">
      <thead>
        <tr><th scope="col">Siege</th><th scope="col">Zahlt</th><th scope="col">Siege</th><th scope="col">Zahlt</th></tr>
      </thead>
      <tbody>
        {Array.from({ length: HALF }, (_, i) => (
          <tr key={i}>
            <td>{i + 1}</td><td>{formatMult(rpsMult(i + 1))}</td>
            <td>{i + 1 + HALF}</td><td>{formatMult(rpsMult(i + 1 + HALF))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </>
)
