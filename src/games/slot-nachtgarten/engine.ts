import { pickWeighted, sum } from '../../core/engine/math.ts'
import { instant, type GameEngine } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'
import { S1_LINES, S1_PAIR, S1_PAY, S1_WEIGHTS } from './config.ts'

export type SlotOptions = Record<string, never>
export interface LineWin {
  line: number
  symbol: number
  count: number
  /** Gewinn in Hundertsteln des Gesamteinsatzes */
  pay: number
}
export interface GardenState {
  stake: number
  /** Walze für Walze, je von oben nach unten: Index = Walze × 3 + Reihe */
  grid: number[]
  wins: LineWin[]
  /** Summe in Hundertsteln des Gesamteinsatzes */
  total: number
}

const TOTAL = sum(S1_WEIGHTS)

export function evaluateGarden(grid: readonly number[]): LineWin[] {
  const wins: LineWin[] = []
  S1_LINES.forEach((rows, line) => {
    const [a, b, c] = rows.map((row, reel) => grid[reel * 3 + row]!)
    if (a !== b) return
    if (b === c) wins.push({ line, symbol: a!, count: 3, pay: S1_PAY[a!]! })
    else if (a === 0) wins.push({ line, symbol: 0, count: 2, pay: S1_PAIR })
  })
  return wins
}

export const gardenEngine: GameEngine<SlotOptions, GardenState> = {
  ...instant,
  id: 'nachtgarten',
  rulesVersion: 1,
  validate: () => null,
  start(_o, stake, stream) {
    const grid = Array.from({ length: 9 }, () => pickWeighted(S1_WEIGHTS, stream.nextInt(TOTAL)))
    const wins = evaluateGarden(grid)
    return { stake, grid, wins, total: sum(wins.map((w) => w.pay)) }
  },
  payout: (s) => payoutFor(s.stake, s.total * 100),
  multiplier: (s) => s.total * 100,
  publicView: (s) => s,
}
