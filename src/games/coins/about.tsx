import { useState } from 'react'
import { binomial } from '../../core/engine/math.ts'
import { formatChance, formatMult } from '../../core/money/money.ts'
import { Slider } from '../../ui/controls.tsx'
import { coinsMult } from './engine.ts'
import { Face } from './faces.tsx'

/** Multiplikator und Chance für jede Mindestzahl bei der gewählten Zahl an Münzen */
function Payouts() {
  const [count, setCount] = useState(5)
  const chance = (min: number): number => {
    let ways = 0
    for (let k = min; k <= count; k++) ways += Number(binomial(count, k))
    return ways / 2 ** count
  }
  return (
    <>
      <h3>Auszahlungen</h3>
      <Slider label="Münzen" min={1} max={10} value={count} hint={count} onChange={setCount} />
      <div className="rollbar">
        <table className="tabelle">
          <thead><tr><th scope="col">Mindestens</th><th scope="col">Multiplikator</th><th scope="col">Chance</th></tr></thead>
          <tbody>
            {Array.from({ length: count }, (_, i) => i + 1).map((min) => {
              const mult = coinsMult(count, min)
              return <tr key={min}><td>{min}</td><td>{mult === null ? 'gesperrt' : formatMult(mult)}</td><td>{formatChance(chance(min))}</td></tr>
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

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
    <Payouts />
  </>
)
