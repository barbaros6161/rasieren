import { RANK_NAME } from '../../core/engine/cards.ts'
import { formatAmount, formatMult } from '../../core/money/money.ts'
import { HILO_LIMIT, HILO_MAX_SKIPS, hiloChoices, hiloMult } from './engine.ts'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <g transform="rotate(-9 40 46)">
      <path d="M18 16h33l7 7v50H18z" fill="#2f7f9f" /><path d="M22 20h27l5 5v44H22z" fill="none" stroke="#dfe9f1" strokeWidth="1.500" />
      <path d="m38 32 9 13-9 13-9-13z" fill="#dfe9f1" />
    </g>
    <g transform="rotate(6 72 46)">
      <path d="M50 13h34l8 8v55H50z" fill="#f2f7fa" /><path d="M84 13l8 8h-8z" fill="#a9b7c4" />
      <path d="M71 63c-9-7-14-12-14-18.500a7 7 0 0 1 14-3.200 7 7 0 0 1 14 3.200C85 51 80 56 71 63z" fill="#c0323b" />
      <path d="M55 30l5-12h3l5 12h-3.500l-1-2.800h-4l-1 2.800zM60.500 24.500h2.200l-1.100-3.300z" fill="#c0323b" />
    </g>
    <path d="m103 18 8 10h-5v11h-6V28h-5z" fill="#7fd4f5" />
    <path d="m103 72-8-10h5V51h6v11h5z" fill="#dfe9f1" />
  </svg>
)

const Cell = ({ label, ways }: { label: string; ways: number }) => (
  <td>
    <span className="leise klein" style={{ display: 'block' }}>{label}</span>
    {formatAmount(Math.round((ways * 10_000) / 13))} %, {formatMult(hiloMult(BigInt(ways), 1))}
  </td>
)

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Eine Karte liegt offen. Du tippst, ob die nächste höher oder tiefer ist. Das Ass zählt am wenigsten, der König am meisten.</li>
      <li>Von 2 bis Dame gewinnt ein gleicher Wert bei beiden Tipps. Bei Ass und König kannst du stattdessen auf „Gleich“ tippen.</li>
      <li>Der Multiplikator ist 0,99 geteilt durch die Chancen aller richtigen Tipps, abgerundet auf zwei Stellen. Ein falscher Tipp kostet den Einsatz.</li>
      <li>„Überspringen“ tauscht die offene Karte kostenlos, höchstens {HILO_MAX_SKIPS}-mal je Runde.</li>
      <li>Auszahlen kannst du ab dem ersten richtigen Tipp. Das sind immer mindestens {formatMult(hiloMult(12n, 1))}. Ab {formatMult(HILO_LIMIT)} wird automatisch ausgezahlt.</li>
      <li>Jede Karte wird neu gezogen, alle 13 Werte sind gleich wahrscheinlich. Frühere Karten haben keinen Einfluss.</li>
    </ul>
    <h3>Chance und Multiplikator des ersten Tipps</h3>
    <div className="rollbar">
      <table className="tabelle">
        <thead><tr><th>Karte</th><th>Erste Wahl</th><th>Zweite Wahl</th></tr></thead>
        <tbody>
          {RANK_NAME.slice(1).map((name, i) => {
            const { a, b } = hiloChoices(i + 1)
            return <tr key={name}><td>{name}</td><Cell {...a} /><Cell {...b} /></tr>
          })}
        </tbody>
      </table>
    </div>
  </>
)
