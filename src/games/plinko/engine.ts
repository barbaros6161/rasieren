import { LEVELS, type Level } from '../../core/engine/levels.ts'
import { instant, type GameEngine } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'
import { PLINKO_ROWS, PLINKO_TABLE, type PlinkoRows } from './config.ts'

export interface PlinkoOptions {
  rows: PlinkoRows
  risk: Level
}
export interface PlinkoState {
  stake: number
  /** Je Reihe 1 = rechts, 0 = links */
  path: number[]
  /** Fach von links, 0 bis Reihen */
  slot: number
  mult: number
}

/** Multiplikator eines Fachs in Zehntausendsteln */
export const plinkoSlotMult = (rows: PlinkoRows, risk: Level, slot: number): number =>
  PLINKO_TABLE[rows][risk][Math.abs(slot - rows / 2)]! * 100

export const plinkoEngine: GameEngine<PlinkoOptions, PlinkoState> = {
  ...instant,
  id: 'plinko',
  rulesVersion: 1,
  validate: (o) => (PLINKO_ROWS.includes(o.rows) && LEVELS.includes(o.risk) ? null : 'Diese Einstellung gibt es nicht.'),
  start(o, stake, stream) {
    const path = Array.from({ length: o.rows }, () => stream.nextInt(2))
    const slot = path.reduce((a, b) => a + b, 0)
    return { stake, path, slot, mult: plinkoSlotMult(o.rows, o.risk, slot) }
  },
  payout: (s) => payoutFor(s.stake, s.mult),
  multiplier: (s) => s.mult,
  publicView: (s) => s,
}
