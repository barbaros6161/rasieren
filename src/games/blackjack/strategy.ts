import type { Card } from '../../core/engine/cards.ts'
import { total } from './engine.ts'

/** K Karte · H Halten · V Verdoppeln, sonst Karte · W Verdoppeln, sonst Halten · T Teilen */
export type Move = 'K' | 'H' | 'V' | 'W' | 'T'

export interface StrategyRow {
  label: string
  /** Summe, ab der die Zeile gilt; bei Paaren die Zählwerte */
  match: number[]
  /** Ein Zeichen je offener Dealer-Karte: 2 bis 10, dann Ass */
  moves: string
}

/**
 * Basisstrategie für 8 Decks: Dealer bleibt bei jeder 17, Verdoppeln nach dem Teilen, einmal teilen, keine Aufgabe.
 * Das Info-Fenster zeigt genau diese Tabelle, scripts/sim-blackjack.ts spielt sie nach.
 */
export const HARD: StrategyRow[] = [
  { label: '17 +', match: [17], moves: 'HHHHHHHHHH' },
  { label: '13–16', match: [13], moves: 'HHHHHKKKKK' },
  { label: '12', match: [12], moves: 'KKHHHKKKKK' },
  { label: '11', match: [11], moves: 'VVVVVVVVVK' },
  { label: '10', match: [10], moves: 'VVVVVVVVKK' },
  { label: '9', match: [9], moves: 'KVVVVKKKKK' },
  { label: '5–8', match: [0], moves: 'KKKKKKKKKK' },
]
export const SOFT: StrategyRow[] = [
  { label: 'A 8 +', match: [19], moves: 'HHHHHHHHHH' },
  { label: 'A 7', match: [18], moves: 'HWWWWHHKKK' },
  { label: 'A 6', match: [17], moves: 'KVVVVKKKKK' },
  { label: 'A 4–5', match: [15], moves: 'KKVVVKKKKK' },
  { label: 'A 2–3', match: [0], moves: 'KKKVVKKKKK' },
]
/** Paare, die hier fehlen (5 und 10), werden nie geteilt und wie ihre Summe gespielt */
export const PAIRS: StrategyRow[] = [
  { label: 'A, 8', match: [1, 8], moves: 'TTTTTTTTTT' },
  { label: '9', match: [9], moves: 'TTTTTHTTHH' },
  { label: '7', match: [7], moves: 'TTTTTTKKKK' },
  { label: '6', match: [6], moves: 'TTTTTKKKKK' },
  { label: '4', match: [4], moves: 'KKKTTKKKKK' },
  { label: '2, 3', match: [2, 3], moves: 'TTTTTTKKKK' },
]

/** Bester Zug für eine Hand gegen die offene Karte des Dealers */
export function bestMove(cards: readonly Card[], up: Card, can: { double: boolean; split: boolean }): 'hit' | 'stand' | 'double' | 'split' {
  const column = up.rank === 1 ? 9 : Math.min(up.rank, 10) - 2
  if (can.split) {
    const row = PAIRS.find((r) => r.match.includes(Math.min(cards[0]!.rank, 10)))
    if (row?.moves[column] === 'T') return 'split'
  }
  const { value, soft } = total(cards)
  const move = (soft ? SOFT : HARD).find((r) => value >= r.match[0]!)!.moves[column] as Move
  if (move === 'V' || move === 'W') return can.double ? 'double' : move === 'V' ? 'hit' : 'stand'
  return move === 'H' ? 'stand' : 'hit'
}
