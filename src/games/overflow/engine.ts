import { LEVELS, type Level } from '../../core/engine/levels.ts'
import { fairMult } from '../../core/engine/math.ts'
import { RuleError, type GameEngine, type LadderStatus } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'

export interface OverflowOptions {
  level: Level
}
export type OverflowAction = { type: 'fill' } | { type: 'cashout' }
export interface OverflowState {
  stake: number
  level: Level
  /** Gehaltene Füllungen */
  fills: number
  status: LadderStatus
}
export interface OverflowView {
  level: Level
  fills: number
  steps: number
  status: LadderStatus
  mult: number
  nextMult: number | null
  /** Chance der nächsten Füllung in Prozent */
  nextChance: number | null
}

/** Chance je Füllung in Prozent, dass die Schale hält. Verbindlich laut Spec 6.13. */
export const OVERFLOW_CHANCES: Record<Level, readonly number[]> = {
  leicht: [95, 92, 88, 84, 79, 74, 68, 62, 55, 48],
  mittel: [85, 78, 71, 64, 57, 50, 43, 36],
  schwer: [60, 52, 45, 38, 32, 26],
  extrem: [10, 8, 6, 5],
}

export function overflowMult(level: Level, fills: number): number {
  if (fills === 0) return 0
  let num = 1n
  for (const p of OVERFLOW_CHANCES[level].slice(0, fills)) num *= BigInt(p)
  return fairMult(num, 100n ** BigInt(fills))
}

export const overflowEngine: GameEngine<OverflowOptions, OverflowState, OverflowAction> = {
  id: 'ueberlauf',
  rulesVersion: 1,
  validate: (o) => (LEVELS.includes(o.level) ? null : 'Diese Stufe gibt es nicht.'),
  start: (o, stake) => ({ stake, level: o.level, fills: 0, status: 'open' }),
  act(s, a, stream) {
    if (s.status !== 'open') throw new RuleError('Diese Runde ist bereits beendet.')
    if (a.type === 'cashout') {
      if (s.fills === 0) throw new RuleError('Fülle zuerst einmal.')
      return { ...s, status: 'won' }
    }
    const chances = OVERFLOW_CHANCES[s.level]
    const holds = stream.nextInt(10_000) < chances[s.fills]! * 100
    if (!holds) return { ...s, status: 'lost' }
    const fills = s.fills + 1
    return { ...s, fills, status: fills === chances.length ? 'won' : 'open' }
  },
  extraStake: () => 0,
  isFinished: (s) => s.status !== 'open',
  payout: (s) => (s.status === 'won' ? payoutFor(s.stake, overflowMult(s.level, s.fills)) : 0),
  multiplier: (s) => (s.status === 'won' ? overflowMult(s.level, s.fills) : 0),
  publicView(s): OverflowView {
    const chances = OVERFLOW_CHANCES[s.level]
    const more = s.fills < chances.length
    return {
      level: s.level,
      fills: s.fills,
      steps: chances.length,
      status: s.status,
      mult: overflowMult(s.level, s.fills),
      nextMult: more ? overflowMult(s.level, s.fills + 1) : null,
      nextChance: more ? chances[s.fills]! : null,
    }
  },
}
