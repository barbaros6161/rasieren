import { binomial, fairMult } from '../../core/engine/math.ts'
import { instant, type GameEngine } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'

export type CoinSide = 'klinge' | 'griff'
export interface CoinsOptions {
  count: number
  side: CoinSide
  /** So viele Münzen müssen mindestens passen */
  min: number
}
export interface CoinsState {
  stake: number
  coins: CoinSide[]
  matches: number
  win: boolean
  mult: number
}

/** Multiplikator in Zehntausendsteln oder null, wenn die Kombination gesperrt ist (unter 1,01×) */
export function coinsMult(count: number, min: number): number | null {
  if (min < 1 || min > count) return null
  let ways = 0n
  for (let k = min; k <= count; k++) ways += binomial(count, k)
  const mult = fairMult(ways, 1n << BigInt(count))
  return mult >= 10_100 ? mult : null
}

export const coinsEngine: GameEngine<CoinsOptions, CoinsState> = {
  ...instant,
  id: 'muenzwurf',
  rulesVersion: 1,
  validate(o) {
    if (!Number.isInteger(o.count) || o.count < 1 || o.count > 10 || (o.side !== 'klinge' && o.side !== 'griff')) return 'Wirf 1 bis 10 Münzen.'
    return coinsMult(o.count, o.min) === null ? 'Diese Kombination ist gesperrt.' : null
  },
  start(o, stake, stream) {
    const coins = Array.from({ length: o.count }, (): CoinSide => (stream.nextInt(2) === 0 ? 'klinge' : 'griff'))
    const matches = coins.filter((c) => c === o.side).length
    return { stake, coins, matches, win: matches >= o.min, mult: coinsMult(o.count, o.min)! }
  },
  payout: (s) => (s.win ? payoutFor(s.stake, s.mult) : 0),
  multiplier: (s) => (s.win ? s.mult : 0),
  publicView: (s) => s,
}
