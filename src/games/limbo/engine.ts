import { instant, type GameEngine } from '../../core/engine/types.ts'
import { limboHundredths } from '../../core/fairness/stream.ts'
import { payoutFor } from '../../core/money/money.ts'

export interface LimboOptions {
  /** Ziel in Hundertsteln, 101 bis 100.000.000 */
  target: number
}
export interface LimboState {
  stake: number
  target: number
  /** Gezogener Multiplikator in Hundertsteln */
  result: number
  win: boolean
}

export const LIMBO_MIN = 101
export const LIMBO_MAX = 100_000_000

export const limboEngine: GameEngine<LimboOptions, LimboState> = {
  ...instant,
  id: 'limbo',
  rulesVersion: 1,
  validate: (o) =>
    Number.isInteger(o.target) && o.target >= LIMBO_MIN && o.target <= LIMBO_MAX
      ? null
      : 'Das Ziel muss zwischen 1,01× und 1.000.000× liegen.',
  start(o, stake, stream) {
    const result = limboHundredths(stream.nextU32())
    return { stake, target: o.target, result, win: result >= o.target }
  },
  payout: (s) => (s.win ? payoutFor(s.stake, s.target * 100) : 0),
  multiplier: (s) => (s.win ? s.target * 100 : 0),
  publicView: (s) => s,
}
