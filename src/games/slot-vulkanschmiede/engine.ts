import { pickWeighted, sum } from '../../core/engine/math.ts'
import { instant, type GameEngine } from '../../core/engine/types.ts'
import type { RandomSource } from '../../core/fairness/stream.ts'
import { payoutFor } from '../../core/money/money.ts'
import type { SlotOptions } from '../slot-nachtgarten/engine.ts'
import {
  S3_CAP, S3_FREE_SPINS, S3_FREE_START, S3_FREE_STEP, S3_LADDER, S3_MAX_FREE, S3_PAY, S3_RETRIGGER, S3_SCATTER, S3_WEIGHTS, S3_WILD,
} from './config.ts'

export interface WayWin {
  symbol: number
  reels: number
  ways: number
  /** Gewinn vor dem Multiplikator, in Hundertsteln des Gesamteinsatzes */
  pay: number
}
export interface Cascade {
  /** Feld vor dem Verschwinden: Index = Walze × 3 + Reihe */
  grid: number[]
  wins: WayWin[]
  /** Zellen, die verschwinden */
  cleared: number[]
  mult: number
  pay: number
}
export interface ForgeSpin {
  free: boolean
  cascades: Cascade[]
  /** Feld nach der letzten Lawine */
  final: number[]
  scatters: number
  pay: number
  awarded: number
}
export interface ForgeState {
  stake: number
  spins: ForgeSpin[]
  total: number
  capped: boolean
}

const REELS = 5
const ROWS = 3
const TOTAL = sum(S3_WEIGHTS)

function drawCell(reel: number, stream: RandomSource): number {
  const symbol = pickWeighted(S3_WEIGHTS, stream.nextInt(TOTAL))
  // Der Funke erscheint nur auf Walze 2 bis 4, sonst wird daraus Kohle
  return symbol === S3_WILD && (reel === 0 || reel === REELS - 1) ? 0 : symbol
}

export function evaluateForge(grid: readonly number[]): { wins: WayWin[]; cleared: number[] } {
  const wins: WayWin[] = []
  const cleared = new Set<number>()
  for (const symbol of new Set(grid.slice(0, ROWS))) {
    if (symbol === S3_SCATTER || symbol === S3_WILD) continue
    let ways = 1
    let reels = 0
    const cells: number[] = []
    for (let r = 0; r < REELS; r++) {
      const hits: number[] = []
      for (let y = 0; y < ROWS; y++) {
        const cell = grid[r * ROWS + y]!
        if (cell === symbol || cell === S3_WILD) hits.push(r * ROWS + y)
      }
      if (hits.length === 0) break
      ways *= hits.length
      reels++
      cells.push(...hits)
    }
    if (reels < 3) continue
    wins.push({ symbol, reels, ways, pay: S3_PAY[symbol]![reels - 3]! * ways })
    for (const c of cells) cleared.add(c)
  }
  return { wins, cleared: [...cleared].sort((a, b) => a - b) }
}

function collapse(grid: readonly number[], cleared: readonly number[], stream: RandomSource): number[] {
  const next = [...grid]
  const gone = new Set(cleared)
  for (let r = 0; r < REELS; r++) {
    let write = ROWS - 1
    for (let y = ROWS - 1; y >= 0; y--) if (!gone.has(r * ROWS + y)) next[r * ROWS + write--] = grid[r * ROWS + y]!
    while (write >= 0) next[r * ROWS + write--] = drawCell(r, stream)
  }
  return next
}

/** room: Was bis zur Obergrenze noch frei ist */
function spin(free: boolean, startMult: number, room: number, stream: RandomSource): { spin: ForgeSpin; mult: number } {
  let grid = Array.from({ length: REELS * ROWS }, (_, i) => drawCell(Math.floor(i / ROWS), stream))
  const cascades: Cascade[] = []
  let mult = startMult
  let total = 0
  for (;;) {
    const { wins, cleared } = evaluateForge(grid)
    if (wins.length === 0) break
    const factor = free ? mult : S3_LADDER[Math.min(cascades.length, S3_LADDER.length - 1)]!
    const pay = Math.min(room - total, sum(wins.map((w) => w.pay)) * factor)
    cascades.push({ grid, wins, cleared, mult: factor, pay })
    total += pay
    if (free) mult += S3_FREE_STEP
    if (total >= room) break
    grid = collapse(grid, cleared, stream)
  }
  const scatters = grid.filter((c) => c === S3_SCATTER).length
  const awarded = scatters >= 3 && total < room ? (free ? S3_RETRIGGER : S3_FREE_SPINS) : 0
  return { spin: { free, cascades, final: grid, scatters, pay: total, awarded }, mult }
}

export const forgeEngine: GameEngine<SlotOptions, ForgeState> = {
  ...instant,
  id: 'vulkanschmiede',
  rulesVersion: 1,
  validate: () => null,
  start(_o, stake, stream) {
    const first = spin(false, 1, S3_CAP, stream)
    const spins = [first.spin]
    let total = first.spin.pay
    let left = first.spin.awarded
    let mult = S3_FREE_START
    while (left > 0 && spins.length - 1 < S3_MAX_FREE && total < S3_CAP) {
      const next = spin(true, mult, S3_CAP - total, stream)
      spins.push(next.spin)
      mult = next.mult
      total += next.spin.pay
      left += next.spin.awarded - 1
    }
    return { stake, spins, total, capped: total >= S3_CAP }
  },
  payout: (s) => payoutFor(s.stake, s.total * 100),
  multiplier: (s) => s.total * 100,
  publicView: (s) => s,
}
