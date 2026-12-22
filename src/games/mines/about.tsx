import { useState } from 'react'
import { binomial } from '../../core/engine/math.ts'
import { formatMult } from '../../core/money/money.ts'
import { Slider } from '../../ui/controls.tsx'
import { FIELDS, minesMult } from './engine.ts'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    {[0, 1, 2].flatMap((y) => [0, 1, 2, 3].map((x) => (
      <path key={`${x}-${y}`} transform={`translate(${17 + x * 22} ${13 + y * 22})`} d="M0 0h15l5 5v15H0z" fill={(x + y) % 2 ? '#4d5f6f' : '#5d7081'} />
    )))}
    <path d="M39 35h15l5 5v15H39z" fill="#12202a" />
    <path d="m49 38 7 7-7 9-7-9z" fill="#7fd4f5" />
    <path d="m49 38 7 7h-14z" fill="#d6f4ff" />
    <path d="M83 13h15l5 5v15H83z" fill="#2a1713" />
    <path d="M86 20h14v2.500c-1.500 0-1.500 3 0 3V28H86v-2.500c1.500 0 1.500-3 0-3z" fill="#b5653a" />
  </svg>
)

const percent = new Intl.NumberFormat('de-DE', { maximumSignificantDigits: 3 })

/** Alle Multiplikatoren zur gewählten Minenzahl, berechnet mit derselben Funktion wie die Auszahlung */
function Payouts() {
  const [mines, setMines] = useState(3)
  const safe = FIELDS - mines
  return (
    <>
      <h3>Auszahlungen</h3>
      <Slider label="Minen" min={1} max={24} value={mines} hint={mines} onChange={setMines} />
      <div className="rollbar">
        <table className="tabelle">
          <thead><tr><th>Kristalle</th><th>Multiplikator</th><th>Chance</th></tr></thead>
          <tbody>
            {Array.from({ length: safe }, (_, i) => i + 1).map((k) => (
              <tr key={k}><td>{k}</td><td>{formatMult(minesMult(mines, k))}</td><td>{percent.format((Number(binomial(safe, k)) / Number(binomial(FIELDS, k))) * 100)} %</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export const Rules = () => (
  <>
  <ul className="regeln">
    <li>Unter 25 Kacheln liegen 1 bis 24 rostige Klingen. Die Zahl bestimmst du.</li>
    <li>Jede Kachel mit Kristall erhöht den Multiplikator. Eine Klinge beendet die Runde, und der Einsatz ist weg.</li>
    <li>Nach jeder sicheren Kachel kannst du auszahlen.</li>
    <li>Die Klingen liegen schon beim Setzen fest. Am Ende siehst du alle.</li>
    <li>Höchster Multiplikator: 5.148.297×.</li>
    <li>Auto: Tippe die Kacheln an, die jede Runde aufgedeckt werden sollen. Danach wird ausgezahlt.</li>
  </ul>
  <Payouts />
  </>
)
