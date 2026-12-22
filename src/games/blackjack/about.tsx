import { BRAND } from '../../config/brand.ts'
import type { Card } from '../../core/engine/cards.ts'
import { formatAmount } from '../../core/money/money.ts'
import { blackjackEngine, type BlackjackState, type HandResult } from './engine.ts'
import { HARD, PAIRS, SOFT, type Move, type StrategyRow } from './strategy.ts'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <g transform="rotate(-11 42 46)">
      <rect x="22" y="14" width="44" height="62" rx="4" fill="#b9c8d4" />
      <text x="27" y="34" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="21" fill="#a32a33">K</text>
      <path d="m31 40 5 7-5 7-5-7z" fill="#a32a33" />
    </g>
    <g transform="rotate(8 72 44)">
      <rect x="49" y="10" width="46" height="66" rx="4" fill="#f4f8fb" />
      <path d="M49 14a4 4 0 0 1 4-4h38a4 4 0 0 1 4 4v3H49z" fill="#fff" />
      <text x="54" y="32" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="23" fill="#17202a">A</text>
      <path d="M74 29c-3 7-14 11-14 19a7.2 7.2 0 0 0 12.500 4.6L70 62h8l-2.500-9.4A7.2 7.2 0 0 0 88 48c0-8-11-12-14-19z" fill="#17202a" />
    </g>
    <path d="M70 56h26l8 8v18H70z" fill="#7fd4f5" />
    <text x="87" y="76.5" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="21" fill="#0b0e12">21</text>
  </svg>
)

/** Auszahlung einer einzelnen Hand, berechnet von der Spiellogik */
const paid = (stake: number, result: HandResult, insurance: number | null = null): string => {
  const ace: Card = { rank: 1, suit: 1 }
  const state: BlackjackState = {
    seats: [{ stake, split: false, insurance, hands: [{ cards: [], stake: insurance === null ? stake : 0, doubled: false, done: true, result }] }],
    dealer: insurance === null ? [] : [ace, { rank: 13, suit: 1 }],
    phase: 'done', seat: 0, hand: 0, shoe: { order: [], pos: 0 },
  }
  return `${formatAmount(blackjackEngine.payout(state))} ${BRAND.coinCode}`
}

const SIGN: Record<Move, string> = { K: 'K', H: 'H', V: 'V', W: 'V*', T: 'T' }
const UP = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A']

const Rows = ({ title, rows }: { title: string; rows: StrategyRow[] }) => (
  <tbody>
    <tr><th>{title}</th>{UP.map((u) => <th key={u} scope="col">{u}</th>)}</tr>
    {rows.map((row) => (
      <tr key={row.label}>
        <th scope="row">{row.label}</th>
        {[...row.moves].map((m, i) => <td key={i} className={`zug-${m}`}>{SIGN[m as Move]}</td>)}
      </tr>
    ))}
  </tbody>
)

/** Zehnerkarten und alle Karten, die nach dem offenen Ass noch im Schuh sind */
const TENS = 128
const REST = 415

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Komm näher an 21 als der Dealer, ohne darüber zu liegen. Bildkarten zählen 10, das Ass 1 oder 11.</li>
      <li>Du spielst 1 bis 5 Plätze, jeden mit eigenem Einsatz. Gespielt wird von links nach rechts.</li>
      <li>8 Decks, vor jeder Runde neu gemischt. Der Dealer bleibt bei jeder 17 stehen, auch bei A 6.</li>
      <li>Zeigt der Dealer ein Ass oder eine Zehnerkarte, prüft er zuerst auf Blackjack.</li>
      <li>Verdoppeln: noch einmal der Einsatz, genau eine Karte. Geht mit den ersten zwei Karten, auch nach dem Teilen.</li>
      <li>Teilen: einmal je Platz bei gleichem Zählwert, also auch König und Dame. Geteilte Asse bekommen je eine Karte.</li>
      <li>21 nach dem Teilen zahlt wie ein normaler Gewinn. Aufgeben gibt es nicht.</li>
    </ul>

    <table className="tabelle">
      <thead><tr><th>Bei 10,00 {BRAND.coinCode} Einsatz</th><th>Auszahlung</th></tr></thead>
      <tbody>
        <tr><td>Blackjack (3:2)</td><td>{paid(1000, 'blackjack')}</td></tr>
        <tr><td>Gewonnen (1:1)</td><td>{paid(1000, 'win')}</td></tr>
        <tr><td>Unentschieden</td><td>{paid(1000, 'push')}</td></tr>
        <tr><td>Verloren oder überkauft</td><td>{paid(1000, 'loss')}</td></tr>
        <tr><td>Versicherung zu 5,00 {BRAND.coinCode} (2:1)</td><td>{paid(1000, 'loss', 500)}</td></tr>
      </tbody>
    </table>

    <h3>Lohnt sich die Versicherung?</h3>
    <p>
      Nein. Sie gewinnt nur, wenn unter dem Ass eine Zehnerkarte liegt. Das trifft auf {TENS} der übrigen {REST} Karten zu, also auf {formatAmount((TENS / REST) * 10_000)} %.
      Damit sich 2:1 trägt, müssten es {formatAmount(10_000 / 3)} % sein. Von 10,00 {BRAND.coinCode} Versicherung kommen im Schnitt nur {formatAmount(Math.floor((3 * TENS * 1000) / REST))} {BRAND.coinCode} zurück. Das gilt auch, wenn du selbst Blackjack hast.
    </p>

    <h3>Basisstrategie</h3>
    <p>Der beste Zug für jede Hand. Links steht deine Hand, oben die offene Karte des Dealers. Wer sich daran hält, kommt auf 99,5&nbsp;%&nbsp;RTP.</p>
    <table className="bj-strategie">
      <Rows title="Hart" rows={HARD} />
      <Rows title="Weich" rows={SOFT} />
      <Rows title="Paar" rows={PAIRS} />
    </table>
    <p className="leise klein">
      K: Karte. H: Halten. T: Teilen. V: Verdoppeln, sonst Karte. V*: Verdoppeln, sonst Halten. In einer weichen Hand zählt das Ass 11.
      Paare aus Fünfen und Zehnerkarten nie teilen, sondern nach ihrer Summe spielen.
    </p>
  </>
)
