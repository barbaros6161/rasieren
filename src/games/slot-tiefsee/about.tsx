import { formatMult } from '../../core/money/money.ts'
import { Lines } from '../slot-nachtgarten/about.tsx'
import { S2_FREE_SPINS, S2_LINES, S2_MAX_FREE, S2_MULT, S2_PAY, S2_SCATTER, S2_SCATTER_PAY, S2_SYMBOLS, S2_WILD, S2_WILD_PAY } from './config.ts'
import { SEA_SYMBOLS } from './symbols.tsx'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M36 50 2 66v20l40-24z" fill="#d9fff4" opacity="0.18" />
    <path d="M0 80c16-7 34-6 52-2s42 5 68-4v18H0z" fill="#062a31" />
    <path d="M100 34l12-8v36l-12-8z" fill="#8f5a1b" />
    <path d="M108 42h5v5h-5z" fill="#f2c164" />
    <path d="M58 22h20l4 12H54z" fill="#d1923a" />
    <path d="M62 22V11h10" stroke="#f2c164" strokeWidth="4" strokeLinecap="round" fill="none" />
    <path d="M30 46c0-11 14-17 34-17 22 0 38 6 38 17S86 64 64 64 30 57 30 46z" fill="#e2a344" />
    <path d="M30 46c0 11 14 18 34 18s38-7 38-18c-8 6-22 9-38 9s-28-3-34-9z" fill="#a56a22" />
    <path d="M42 35c7-3 15-4 24-4" stroke="#ffe5a6" strokeWidth="3" strokeLinecap="round" fill="none" />
    <circle cx="46" cy="46" r="9.500" fill="#7c4c14" />
    <circle cx="46" cy="46" r="7" fill="#9ffcf0" />
    <path d="M42 45c.6-2 2-3.300 4-3.500" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" fill="none" />
    <circle cx="68" cy="46" r="6.500" fill="#7c4c14" />
    <circle cx="68" cy="46" r="4.500" fill="#54d7dc" />
    <circle cx="86" cy="45" r="5.500" fill="#7c4c14" />
    <circle cx="86" cy="45" r="3.700" fill="#54d7dc" />
    <circle cx="17" cy="71" r="6" fill="#eef6fb" />
    <circle cx="15" cy="69" r="2" fill="#fff" />
    <path d="M96 20h.1M103 12h.1M92 10h.1" stroke="#a8fff2" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
  </svg>
)

const PAY = S2_SYMBOLS.map((name, i) => ({ name, i, pay: i === S2_SCATTER ? S2_SCATTER_PAY : i === S2_WILD ? S2_WILD_PAY : S2_PAY[i]! })).reverse()

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>5 Walzen, 3 Reihen, {S2_LINES.length} Linien. Gleiche Symbole gewinnen ab der ersten Walze, je Linie zählt der höchste Gewinn.</li>
      <li>Die Perle (Wild) ersetzt alles außer dem Bullauge.</li>
      <li>Bullaugen (Scatter) zählen an jeder Stelle. Ab 3 gibt es {S2_FREE_SPINS} Freispiele, in denen alle Liniengewinne ×{S2_MULT} zählen.</li>
      <li>Ab 3 weiteren Bullaugen kommen {S2_FREE_SPINS} Freispiele dazu, höchstens {S2_MAX_FREE} je Runde.</li>
      <li>Alle Werte sind Vielfache des Gesamteinsatzes.</li>
      <li>36,7 % der Runden zahlen etwas aus, 18,3 % mehr als den Einsatz. Freispiele kommen im Schnitt alle 107 Spins.</li>
    </ul>
    <table className="tabelle">
      <thead><tr><th scope="col" style={{ paddingLeft: 0 }}>Symbol</th><th scope="col">3</th><th scope="col">4</th><th scope="col">5</th></tr></thead>
      <tbody>
        {PAY.map(({ name, i, pay }) => {
          const Symbol = SEA_SYMBOLS[i]!
          return (
            <tr key={name}>
              <th scope="row" style={{ paddingLeft: 0 }}><span className="gewinnplan" style={{ gridTemplateColumns: '38px 1fr', alignItems: 'center', gap: 8, color: 'var(--text)' }}><Symbol />{name}</span></th>
              {pay.map((p, n) => <td key={n} style={{ paddingInline: 4 }}>{formatMult(p * 100)}</td>)}
            </tr>
          )
        })}
      </tbody>
    </table>
    <Lines reels={5} lines={S2_LINES} />
  </>
)
