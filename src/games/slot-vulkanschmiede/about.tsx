import { formatMult } from '../../core/money/money.ts'
import { S3_CAP, S3_FREE_SPINS, S3_FREE_START, S3_FREE_STEP, S3_LADDER, S3_MAX_FREE, S3_PAY, S3_RETRIGGER, S3_SCATTER, S3_SYMBOLS, S3_WILD } from './config.ts'
import { FORGE_SYMBOLS } from './symbols.tsx'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M2 90C24 74 34 46 44 23h32c10 23 20 51 42 67z" fill="#1c0b08" />
    <path d="M44 23h32l5 12c-3 3-6-1-8 3s-5-3-8 0-5 5-8-1-5 3-8 0-6 3-9-3z" fill="#ff5a17" />
    <path d="M44 23h32l2 5c-5 3-8 0-12 2s-8 1-12-1-8 2-12-1z" fill="#ffb02e" />
    <path d="M47 19C40 17 42 11 37 7c8 0 13 4 13 11zM57 18c-5-7 3-10 1-17 9 5 12 10 7 17zM71 19c-2-6 4-7 5-12 5 4 4 10-1 13z" fill="#ff7a24" />
    <path d="M60 18c-2-4 1-6 1-10 4 4 4 7 2 10z" fill="#ffe08d" />
    <path d="M42 80h38l4 6H38z" fill="#363d47" />
    <path d="M50 66h22c0 8 3 11 8 12v3H42v-3c5-1 8-4 8-12z" fill="#6f7c8a" />
    <path d="M42 53h52v7c-12 0-16 3-19 9H52c-3-7-13-9-28-10 2-4 9-6 18-6z" fill="#5f6b79" />
    <path d="M42 53h52v4H29c3-3 8-4 13-4z" fill="#d8e2ea" />
    <path d="M54 46h26l2 7H52z" fill="#ff7a2a" />
    <path d="M56.500 47.500H77l.8 2.500H55.700z" fill="#ffe7ab" />
    <path d="M48 44l-6-6M86 44l6-6M96 48l7-3M39 49l-7-3" stroke="#ffc069" strokeWidth="3" strokeLinecap="round" />
  </svg>
)

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>5 Walzen, 3 Reihen, {3 ** 5} Gewinnwege. Ein Symbol gewinnt, wenn es ab der ersten Walze auf mindestens 3 Walzen nebeneinander liegt. Der Tabellenwert zählt je Weg.</li>
      <li>Lawine: Gewinnende Symbole verschwinden, neue rücken nach, bis nichts mehr gewinnt.</li>
      <li>Der Multiplikator steigt mit jeder Lawine: {S3_LADDER.map((m) => `×${m}`).join(', ')}. Er beginnt bei jedem Spin neu.</li>
      <li>Der Funke (Wild) ersetzt alles außer der Esse und erscheint nur auf den Walzen 2 bis 4.</li>
      <li>Liegen am Ende eines Spins mindestens 3 Essen (Scatter), starten {S3_FREE_SPINS} Freispiele. Dort beginnt der Multiplikator bei ×{S3_FREE_START}, steigt je Gewinnlawine um {S3_FREE_STEP} und bleibt bis zum Ende erhalten.</li>
      <li>Ab 3 Essen in einem Freispiel kommen {S3_RETRIGGER} dazu, höchstens {S3_MAX_FREE} je Runde.</li>
      <li>Bei {formatMult(S3_CAP * 100)} endet die Runde sofort mit diesem Gewinn.</li>
      <li>32,4 % der Runden zahlen etwas aus, 8,9 % mehr als den Einsatz. Freispiele kommen im Schnitt alle 129 Spins.</li>
    </ul>
    <table className="tabelle">
      <thead><tr><th scope="col" style={{ paddingLeft: 0 }}>Je Weg</th><th scope="col">3 Walzen</th><th scope="col">4</th><th scope="col">5</th></tr></thead>
      <tbody>
        {S3_SYMBOLS.map((name, i) => {
          const Symbol = FORGE_SYMBOLS[i]!
          return (
            <tr key={name}>
              <th scope="row" style={{ paddingLeft: 0 }}><span className="gewinnplan" style={{ gridTemplateColumns: '38px 1fr', alignItems: 'center', gap: 8, color: 'var(--text)' }}><Symbol />{name}</span></th>
              {i === S3_WILD || i === S3_SCATTER
                ? <td colSpan={3}>{i === S3_WILD ? 'Wild' : `ab 3: ${S3_FREE_SPINS} Freispiele`}</td>
                : S3_PAY[i]!.map((p, n) => <td key={n} style={{ paddingInline: 4 }}>{formatMult(p * 100)}</td>)}
            </tr>
          )
        }).reverse()}
      </tbody>
    </table>
  </>
)
