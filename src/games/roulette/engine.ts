import { instant, type GameEngine } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'
import { colorOf, RED, ROULETTE_BETS, WHEEL_ORDER } from './config.ts'

export { colorOf, RED, ROULETTE_BETS, WHEEL_ORDER }
export type { BetInfo } from './config.ts'

export interface RouletteOptions {
  /** Wettschlüssel → Einsatz in Hundertsteln */
  bets: Record<string, number>
}
export interface RouletteState {
  number: number
  payout: number
  wins: string[]
}
export const rouletteEngine: GameEngine<RouletteOptions, RouletteState> = {
  ...instant,
  id: 'roulette',
  rulesVersion: 1,
  validate(o) {
    const entries = Object.entries(o.bets)
    if (entries.length === 0) return 'Platziere zuerst eine Wette.'
    return entries.every(([key, stake]) => ROULETTE_BETS.has(key) && Number.isInteger(stake) && stake > 0) ? null : 'Ungültige Wette.'
  },
  stakeOf: (o) => Object.values(o.bets).reduce((a, b) => a + b, 0),
  start(o, _stake, stream) {
    const number = stream.nextInt(37)
    const wins = Object.keys(o.bets).filter((key) => ROULETTE_BETS.get(key)!.numbers.includes(number))
    const payout = wins.reduce((a, key) => a + payoutFor(o.bets[key]!, ROULETTE_BETS.get(key)!.pays * 10_000), 0)
    return { number, wins, payout }
  },
  payout: (s) => s.payout,
  publicView: (s) => s,
}
