import { LEVELS, type Level } from '../../core/engine/levels.ts'
import { binomial, fairMult } from '../../core/engine/math.ts'
import { RuleError, type GameEngine, type LadderStatus } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'

export interface ParcoursOptions {
  level: Level
}
export type ParcoursAction = { type: 'step' } | { type: 'cashout' }
export interface ParcoursState {
  stake: number
  level: Level
  traps: number[]
  /** Geschaffte Schritte */
  steps: number
  status: LadderStatus
}
export interface ParcoursView {
  level: Level
  steps: number
  maxSteps: number
  status: LadderStatus
  mult: number
  nextMult: number | null
  traps: number[] | null
}

export const PLATFORMS = 20
export const PARCOURS_TRAPS: Record<Level, number> = { leicht: 1, mittel: 3, schwer: 5, extrem: 10 }

export const parcoursMult = (level: Level, steps: number): number => {
  if (steps === 0) return 0
  const d = PARCOURS_TRAPS[level]
  return fairMult(binomial(PLATFORMS - steps, d), binomial(PLATFORMS, d))
}

export const parcoursEngine: GameEngine<ParcoursOptions, ParcoursState, ParcoursAction> = {
  id: 'parcours',
  rulesVersion: 1,
  validate: (o) => (LEVELS.includes(o.level) ? null : 'Diese Stufe gibt es nicht.'),
  start: (o, stake, stream) => ({ stake, level: o.level, traps: stream.sample(PLATFORMS, PARCOURS_TRAPS[o.level]), steps: 0, status: 'open' }),
  act(s, a) {
    if (s.status !== 'open') throw new RuleError('Diese Runde ist bereits beendet.')
    if (a.type === 'cashout') {
      if (s.steps === 0) throw new RuleError('Gehe zuerst einen Schritt.')
      return { ...s, status: 'won' }
    }
    if (s.traps.includes(s.steps)) return { ...s, status: 'lost' }
    const steps = s.steps + 1
    return { ...s, steps, status: steps === PLATFORMS - PARCOURS_TRAPS[s.level] ? 'won' : 'open' }
  },
  extraStake: () => 0,
  isFinished: (s) => s.status !== 'open',
  payout: (s) => (s.status === 'won' ? payoutFor(s.stake, parcoursMult(s.level, s.steps)) : 0),
  multiplier: (s) => (s.status === 'won' ? parcoursMult(s.level, s.steps) : 0),
  publicView(s): ParcoursView {
    const maxSteps = PLATFORMS - PARCOURS_TRAPS[s.level]
    return {
      level: s.level,
      steps: s.steps,
      maxSteps,
      status: s.status,
      mult: parcoursMult(s.level, s.steps),
      nextMult: s.steps < maxSteps ? parcoursMult(s.level, s.steps + 1) : null,
      traps: s.status === 'open' ? null : s.traps,
    }
  },
}
