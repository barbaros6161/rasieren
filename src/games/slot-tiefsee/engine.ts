import { pickWeighted, sum } from '../../core/engine/math.ts'
import { instant, type GameEngine } from '../../core/engine/types.ts'
import type { RandomSource } from '../../core/fairness/stream.ts'
import { payoutFor } from '../../core/money/money.ts'
import type { LineWin, SlotOptions } from '../slot-nachtgarten/engine.ts'
import { S2_FREE_SPINS, S2_LINES, S2_MAX_FREE, S2_MULT, S2_PAY, S2_SCATTER, S2_SCATTER_PAY, S2_WEIGHTS, S2_WILD, S2_WILD_PAY } from './config.ts'

export interface SeaSpin {
  free: boolean
  grid: number[]
  wins: LineWin[]
  scatters: number
  scatterPay: number
  /** Gewinn dieses Spins in Hundertsteln des Gesamteinsatzes, Verdreifachung eingerechnet */
  pay: number
  /** Neu gewonnene Freispiele */
  awarded: number
}
export interface SeaState {
  stake: number
  spins: SeaSpin[]
  total: number
}

const TOTAL = sum(S2_WEIGHTS)

export function evaluateSea(grid: readonly number[]): LineWin[] {
  const wins: LineWin[] = []
  S2_LINES.forEach((rows, line) => {
    const cells = rows.map((row, reel) => grid[reel * 3 + row]!)
    let wilds = 0
    while (wilds < 5 && cells[wilds] === S2_WILD) wilds++
    let best: LineWin | null = wilds >= 3 ? { line, symbol: S2_WILD, count: wilds, pay: S2_WILD_PAY[wilds - 3]! } : null
    const symbol = cells[wilds]
    if (symbol !== undefined && symbol !== S2_SCATTER) {
      let count = wilds
      while (count < 5 && (cells[count] === symbol || cells[count] === S2_WILD)) count++
      const pay = count >= 3 ? S2_PAY[symbol]![count - 3]! : 0
      if (pay > (best?.pay ?? 0)) best = { line, symbol, count, pay }
    }
    if (best) wins.push(best)
  })
  return wins
}

function spin(free: boolean, stream: RandomSource): SeaSpin {
  const grid = Array.from({ length: 15 }, () => pickWeighted(S2_WEIGHTS, stream.nextInt(TOTAL)))
  const wins = evaluateSea(grid)
  const scatters = grid.filter((c) => c === S2_SCATTER).length
  const scatterPay = scatters >= 3 ? S2_SCATTER_PAY[Math.min(scatters, 5) - 3]! : 0
  return {
    free,
    grid,
    wins,
    scatters,
    scatterPay,
    pay: sum(wins.map((w) => w.pay)) * (free ? S2_MULT : 1) + scatterPay,
    awarded: scatters >= 3 ? S2_FREE_SPINS : 0,
  }
}

export const seaEngine: GameEngine<SlotOptions, SeaState> = {
  ...instant,
  id: 'tiefsee',
  rulesVersion: 1,
  validate: () => null,
  start(_o, stake, stream) {
    const spins = [spin(false, stream)]
    let left = spins[0]!.awarded
    while (left > 0 && spins.length - 1 < S2_MAX_FREE) {
      const next = spin(true, stream)
      spins.push(next)
      left += next.awarded - 1
    }
    return { stake, spins, total: sum(spins.map((s) => s.pay)) }
  },
  payout: (s) => payoutFor(s.stake, s.total * 100),
  multiplier: (s) => s.total * 100,
  publicView: (s) => s,
}
