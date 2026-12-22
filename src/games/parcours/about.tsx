import { LEVEL_LABEL, LEVELS } from '../../core/engine/levels.ts'
import { formatMult } from '../../core/money/money.ts'
import { PARCOURS_TRAPS, parcoursMult, PLATFORMS } from './engine.ts'
import { Pinsel } from './Pinsel.tsx'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M12 70h28l5 5v9H12z" fill="#6d7c8a" /><path d="M12 70h28l3 3H12z" fill="#dfe9f1" />
    <path d="m66 64 12 3-4 8 4 7-14-2z" fill="#8a4a2b" /><path d="m66 64 12 3-1 2.500-11-2.500z" fill="#d98a5b" />
    <path d="M82 60h21l5 5v9H82z" fill="#6d7c8a" /><path d="M82 60h21l3 3H82z" fill="#dfe9f1" />
    <path d="M27 66q20-34 50-24" fill="none" stroke="#dfe9f1" strokeOpacity="0.6" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />
    <g transform="translate(56 66) rotate(8) scale(0.560)"><Pinsel /></g>
  </svg>
)

const lastStep = (l: (typeof LEVELS)[number]): number => PLATFORMS - PARCOURS_TRAPS[l]
const STEPS = Array.from({ length: Math.max(...LEVELS.map(lastStep)) }, (_, i) => i + 1)

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Pinsel läuft über {PLATFORMS} Plattformen. Je nach Stufe sind {LEVELS.map((l) => PARCOURS_TRAPS[l]).join(', ').replace(/, (\d+)$/, ' oder $1')} davon Fallen, die beim Betreten wegbrechen.</li>
      <li>Es geht immer genau eine Plattform weiter. Du entscheidest nur, ob er weiterläuft oder du auszahlst.</li>
      <li>Auszahlen kannst du nach jedem geschafften Schritt. Bricht eine Plattform weg, ist der Einsatz verloren.</li>
      <li>Bleiben nur noch Fallen übrig, ist das Ziel erreicht, und es wird automatisch ausgezahlt.</li>
      <li>Die Fallen liegen schon beim Setzen fest. Am Ende siehst du alle.</li>
      <li>Auto: Du legst fest, wie viele Schritte Pinsel je Runde läuft. Danach wird ausgezahlt.</li>
    </ul>
    <h3>Multiplikator je Schritt</h3>
    <p className="leise">Unter jeder Stufe steht die Zahl der Fallen.</p>
    <div className="rollbar">
      <table className="tabelle eng">
        <thead>
          <tr><th>Nr.</th>{LEVELS.map((l) => <th key={l}>{LEVEL_LABEL[l]}<span className="leise klein" style={{ display: 'block' }}>{PARCOURS_TRAPS[l]}</span></th>)}</tr>
        </thead>
        <tbody>
          {STEPS.map((n) => (
            <tr key={n}><td>{n}</td>{LEVELS.map((l) => <td key={l}>{n <= lastStep(l) ? formatMult(parcoursMult(l, n)) : '–'}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  </>
)
