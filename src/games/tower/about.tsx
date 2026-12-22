import { LEVEL_LABEL, LEVELS } from '../../core/engine/levels.ts'
import { formatMult } from '../../core/money/money.ts'
import { TOWER_FLOORS, TOWER_RULES, towerMult } from './engine.ts'

/** Von oben nach unten: linker Rand, Breite und beleuchtetes Fenster */
const ART_FLOORS = [[45, 30, -1], [45, 30, -1], [40, 40, 2], [40, 40, 1], [35, 50, 1]] as const

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M45 19 71 8l4 4v7z" fill="#dfe9f1" />
    {ART_FLOORS.map(([x, w, lit], i) => {
      const y = 21 + i * 11.500
      const step = (w - 2) / 3
      return (
        <g key={i}>
          <path d={`M${x} ${y}h${w}v10H${x}z`} fill="#3f4d5b" />
          <path d={`M${x} ${y}h${w}v1.200H${x}z`} fill="#8fa1b0" />
          {[0, 1, 2].map((k) => <path key={k} d={`M${x + 2 + k * step} ${y + 3}h${step - 4}l2 2v3h-${step - 2}z`} fill={k === lit ? '#7fd4f5' : '#1b242d'} />)}
        </g>
      )
    })}
    <path d="M26 79h68l4 4H22z" fill="#6d7c8a" />
    <path d="m90 40 9-11 9 11M90 52l9-11 9 11" fill="none" stroke="#7fd4f5" strokeWidth="4" />
  </svg>
)

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Der Turm hat {TOWER_FLOORS} Etagen. Du steigst von unten nach oben und wählst je Etage ein Feld.</li>
      <li>Ein sicheres Feld bringt dich eine Etage höher. Eine Falle beendet die Runde, und der Einsatz ist weg.</li>
      <li>Nach jeder geschafften Etage kannst du auszahlen. Ganz oben wird automatisch ausgezahlt.</li>
      <li>Die Fallen stehen schon beim Setzen fest. Am Ende siehst du alle.</li>
      <li>Auto: Wähle von unten nach oben je Etage ein Feld. Nach der letzten gewählten Etage wird ausgezahlt.</li>
    </ul>
    <h3>Felder je Etage</h3>
    <ul className="regeln">
      {LEVELS.map((l) => <li key={l}>{LEVEL_LABEL[l]}: {TOWER_RULES[l].safe} von {TOWER_RULES[l].fields} sicher</li>)}
    </ul>
    <h3>Multiplikator je Etage</h3>
    <div className="rollbar">
      <table className="tabelle" style={{ fontSize: 12 }}>
        <thead><tr><th scope="col">Etage</th>{LEVELS.map((l) => <th key={l} scope="col">{LEVEL_LABEL[l]}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: TOWER_FLOORS }, (_, i) => (
            <tr key={i}><th scope="row">{i + 1}</th>{LEVELS.map((l) => <td key={l}>{formatMult(towerMult(l, i + 1))}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  </>
)
