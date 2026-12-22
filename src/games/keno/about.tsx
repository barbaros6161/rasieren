import { useState } from 'react'
import { LEVEL_LABEL } from '../../core/engine/levels.ts'
import { binomial } from '../../core/engine/math.ts'
import { formatChance, formatMult } from '../../core/money/money.ts'
import { Slider } from '../../ui/controls.tsx'
import { KENO_DRAWS, KENO_MAX_PICKS, KENO_NUMBERS, KENO_RISKS, KENO_TABLE } from './config.ts'

/** Angekreuzte Felder auf dem Schein im Kachelbild */
const MARKED = [2, 5, 11, 12]

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M16 10h57l11 11v57H16z" fill="#c3d0db" />
    <path d="m73 10 11 11H73z" fill="#7d8e9d" />
    {Array.from({ length: 16 }, (_, i) => (
      <path key={i} transform={`translate(${22 + (i % 4) * 14.500} ${17 + Math.floor(i / 4) * 14.500})`} d="M0 0h8.500l3 3v8.500H0z" fill={i === 3 ? 'none' : MARKED.includes(i) ? '#2f7f9f' : '#93a3b1'} />
    ))}
    <circle cx="87" cy="59" r="22" fill="#0b0e12" />
    <circle cx="87" cy="59" r="19" fill="#7fd4f5" />
    <path d="M73.600 45.600a19 19 0 0 1 26.800 0A24 24 0 0 0 73.600 45.600z" fill="#e4f7ff" />
    <circle cx="87" cy="60" r="12.500" fill="#fff" />
    <text x="87" y="66.500" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="18" fill="#0b0e12">24</text>
  </svg>
)

/** Alle Auszahlungen zur gewählten Anzahl, die drei Risikostufen nebeneinander */
function Payouts() {
  const [picks, setPicks] = useState(5)
  const chance = (hits: number): number => Number(binomial(picks, hits) * binomial(KENO_NUMBERS - picks, KENO_DRAWS - hits)) / Number(binomial(KENO_NUMBERS, KENO_DRAWS))
  return (
    <>
      <h3>Auszahlungen</h3>
      <Slider label="Gewählte Zahlen" min={1} max={KENO_MAX_PICKS} value={picks} hint={picks} onChange={setPicks} />
      <div className="rollbar">
        <table className="tabelle eng">
          <thead><tr><th scope="col">Treffer</th>{KENO_RISKS.map((r) => <th key={r} scope="col">{LEVEL_LABEL[r]}</th>)}<th scope="col">Chance</th></tr></thead>
          <tbody>
            {Array.from({ length: picks + 1 }, (_, hits) => (
              <tr key={hits}>
                <td>{hits}</td>
                {KENO_RISKS.map((r) => <td key={r}>{KENO_TABLE[r][picks - 1]![hits] ? formatMult(KENO_TABLE[r][picks - 1]![hits]! * 100) : '–'}</td>)}
                <td>{formatChance(chance(hits))}</td>
              </tr>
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
      <li>Du wählst 1 bis {KENO_MAX_PICKS} von {KENO_NUMBERS} Zahlen. Danach werden {KENO_DRAWS} Zahlen gezogen.</li>
      <li>Je mehr deiner Zahlen gezogen werden, desto höher ist der Multiplikator. Die Leiste unter dem Feld zeigt ihn für deine Auswahl.</li>
      <li>Das Risiko verschiebt die Auszahlung: Bei „Schwer“ zahlen nur viele Treffer, dafür deutlich mehr.</li>
      <li>„Zufallsauswahl“ mischt so viele Zahlen, wie du gerade gewählt hast. Ohne Auswahl sind es {KENO_MAX_PICKS}.</li>
    </ul>
    <Payouts />
  </>
)
