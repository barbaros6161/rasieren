import { formatMult } from '../../core/money/money.ts'
import { BACCARAT_BETS, BACCARAT_LABEL, BACCARAT_PAYS, bankerDraws } from './engine.ts'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <g transform="rotate(-9 38 44)">
      <rect x="17" y="17" width="36" height="51" rx="3.500" fill="#dfe9f1" />
      <path d="M20.500 17h29a3.500 3.500 0 0 1 3.500 3.500V26L17 42V20.500a3.500 3.500 0 0 1 3.500-3.500z" fill="#fff" />
      <path d="M26 34 35 23l9 11-9 13z" fill="#2f7f9f" transform="translate(0 8)" />
    </g>
    <g transform="rotate(8 82 46)">
      <rect x="64" y="19" width="36" height="51" rx="3.500" fill="#f0c987" />
      <path d="M67.500 19h29a3.500 3.500 0 0 1 3.500 3.500V28L64 44V22.500a3.500 3.500 0 0 1 3.500-3.500z" fill="#f9e2b8" />
      <path d="M73 34 82 23l9 11-9 13z" fill="#6b4a1c" transform="translate(0 10)" />
    </g>
    <path d="M46 57h23l5 5v18H46z" fill="#0b0e12" />
    <path d="M48.500 59.500H68l3.500 3.500v14.500h-23z" fill="#7fd4f5" />
    <text x="60" y="75" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="19" fill="#0b0e12">9</text>
  </svg>
)

/** Bei welchen Werten der dritten Spielerkarte zieht die Bank? */
function drawText(total: number): string {
  const values = Array.from({ length: 10 }, (_, i) => i).filter((third) => bankerDraws(total, third))
  if (values.length === 10) return 'immer'
  if (values.length === 0) return 'nie'
  const missing = Array.from({ length: 10 }, (_, i) => i).filter((i) => !values.includes(i))
  return missing.length === 1 ? `alles außer ${missing[0]}` : `${values[0]} bis ${values.at(-1)}`
}

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Spieler und Bank bekommen je zwei Karten. Wer näher an 9 liegt, gewinnt. Du wettest auf Spieler, Bank oder Unentschieden, auch gleichzeitig.</li>
      <li>Ass zählt 1, 2 bis 9 zählen ihren Wert, 10, Bube, Dame und König zählen 0. Von der Summe gilt nur die letzte Ziffer.</li>
      <li>Hat eine Seite mit zwei Karten 8 oder 9, ist sofort Schluss.</li>
      <li>Sonst zieht der Spieler bei 0 bis 5 eine dritte Karte. Zieht er nicht, zieht die Bank bei 0 bis 5.</li>
      <li>Bei Unentschieden bekommst du Einsätze auf Spieler und Bank zurück.</li>
      <li>Gespielt wird mit 8 Decks, vor jeder Runde neu gemischt. Die drei RTP-Werte gelten der Reihe nach für Bank, Spieler und Unentschieden.</li>
      <li>Am PC wählen die Tasten 1 bis 6 den Chip, 7 bis 9 legen ihn auf Spieler, Unentschieden oder Bank.</li>
    </ul>
    <table className="tabelle">
      <thead><tr><th>Wette</th><th>Auszahlung</th></tr></thead>
      <tbody>{BACCARAT_BETS.map((bet) => <tr key={bet}><td>{BACCARAT_LABEL[bet]}</td><td>{formatMult(BACCARAT_PAYS[bet])}</td></tr>)}</tbody>
    </table>
    <h3>Dritte Karte der Bank, wenn der Spieler gezogen hat</h3>
    <table className="tabelle">
      <thead><tr><th>Punkte der Bank</th><th>Zieht, wenn die Spielerkarte zählt</th></tr></thead>
      <tbody>{[0, 1, 2, 3, 4, 5, 6, 7].map((total) => <tr key={total}><td>{total}</td><td>{drawText(total)}</td></tr>)}</tbody>
    </table>
  </>
)
