import { drawCard, newShoe, type Card } from '../../core/engine/cards.ts'
import { instant, type GameEngine } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'

export type BaccaratBet = 'spieler' | 'bank' | 'gleich'
export interface BaccaratOptions {
  bets: Partial<Record<BaccaratBet, number>>
}
export interface BaccaratState {
  player: Card[]
  banker: Card[]
  playerTotal: number
  bankerTotal: number
  winner: BaccaratBet
  payout: number
}

export const BACCARAT_BETS: readonly BaccaratBet[] = ['spieler', 'gleich', 'bank']
export const BACCARAT_LABEL: Record<BaccaratBet, string> = { spieler: 'Spieler', bank: 'Bank', gleich: 'Unentschieden' }
/** Auszahlung inklusive Einsatz in Zehntausendsteln */
export const BACCARAT_PAYS: Record<BaccaratBet, number> = { spieler: 20_000, bank: 19_500, gleich: 100_000 }

export const cardPoints = (card: Card): number => (card.rank >= 10 ? 0 : card.rank)
export const handTotal = (cards: readonly Card[]): number => cards.reduce((a, c) => a + cardPoints(c), 0) % 10

/** Zieht die Bank eine dritte Karte? third = Punktwert der dritten Spielerkarte oder null */
export function bankerDraws(total: number, third: number | null): boolean {
  if (third === null) return total <= 5
  if (total <= 2) return true
  if (total === 3) return third !== 8
  if (total === 4) return third >= 2 && third <= 7
  if (total === 5) return third >= 4 && third <= 7
  if (total === 6) return third === 6 || third === 7
  return false
}

export const baccaratEngine: GameEngine<BaccaratOptions, BaccaratState> = {
  ...instant,
  id: 'baccarat',
  rulesVersion: 1,
  validate(o) {
    const entries = Object.entries(o.bets)
    if (entries.length === 0) return 'Platziere zuerst eine Wette.'
    return entries.every(([k, v]) => k in BACCARAT_PAYS && Number.isInteger(v) && v > 0) ? null : 'Ungültige Wette.'
  },
  stakeOf: (o) => Object.values(o.bets).reduce((a, b) => a + b, 0),
  start(o, _stake, stream) {
    const shoe = newShoe()
    const player: Card[] = []
    const banker: Card[] = []
    for (let i = 0; i < 2; i++) {
      player.push(drawCard(shoe, stream))
      banker.push(drawCard(shoe, stream))
    }
    if (handTotal(player) < 8 && handTotal(banker) < 8) {
      let third: number | null = null
      if (handTotal(player) <= 5) {
        const card = drawCard(shoe, stream)
        player.push(card)
        third = cardPoints(card)
      }
      if (bankerDraws(handTotal(banker), third)) banker.push(drawCard(shoe, stream))
    }
    const playerTotal = handTotal(player)
    const bankerTotal = handTotal(banker)
    const winner: BaccaratBet = playerTotal > bankerTotal ? 'spieler' : playerTotal < bankerTotal ? 'bank' : 'gleich'
    let payout = 0
    for (const bet of BACCARAT_BETS) {
      const stake = o.bets[bet]
      if (!stake) continue
      if (bet === winner) payout += payoutFor(stake, BACCARAT_PAYS[bet])
      else if (winner === 'gleich') payout += stake
    }
    return { player, banker, playerTotal, bankerTotal, winner, payout }
  },
  payout: (s) => s.payout,
  publicView: (s) => s,
}
