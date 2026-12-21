import { LEVELS, type Level } from '../../core/engine/levels.ts'
import { fairMult } from '../../core/engine/math.ts'
import { RuleError, type GameEngine, type LadderStatus } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'

export interface PenaltyOptions {
  level: Level
}
export type PenaltyAction = { type: 'shoot'; zone: number } | { type: 'cashout' }
export interface Shot {
  zone: number
  covered: number[]
  goal: boolean
}
export interface PenaltyState {
  stake: number
  level: Level
  shots: Shot[]
  status: LadderStatus
}
export interface PenaltyView {
  level: Level
  shots: Shot[]
  goals: number
  status: LadderStatus
  mult: number
  nextMult: number | null
}

export const PENALTY_SHOTS = 8
export const PENALTY_ZONES = 5
/** Zonen, die der Torwart abdeckt */
export const PENALTY_COVERED: Record<Level, number> = { leicht: 1, mittel: 2, schwer: 3, extrem: 4 }

export const penaltyMult = (level: Level, goals: number): number =>
  goals === 0 ? 0 : fairMult(BigInt(PENALTY_ZONES - PENALTY_COVERED[level]) ** BigInt(goals), BigInt(PENALTY_ZONES) ** BigInt(goals))

const goalsOf = (s: PenaltyState): number => s.shots.filter((x) => x.goal).length

export const penaltyEngine: GameEngine<PenaltyOptions, PenaltyState, PenaltyAction> = {
  id: 'elfmeter',
  rulesVersion: 1,
  validate: (o) => (LEVELS.includes(o.level) ? null : 'Diese Stufe gibt es nicht.'),
  start: (o, stake) => ({ stake, level: o.level, shots: [], status: 'open' }),
  act(s, a, stream) {
    if (s.status !== 'open') throw new RuleError('Diese Runde ist bereits beendet.')
    if (a.type === 'cashout') {
      if (s.shots.length === 0) throw new RuleError('Triff zuerst einmal.')
      return { ...s, status: 'won' }
    }
    if (!Number.isInteger(a.zone) || a.zone < 0 || a.zone >= PENALTY_ZONES) throw new RuleError('Diese Zone gibt es nicht.')
    const covered = stream.sample(PENALTY_ZONES, PENALTY_COVERED[s.level])
    const goal = !covered.includes(a.zone)
    const shots = [...s.shots, { zone: a.zone, covered, goal }]
    return { ...s, shots, status: !goal ? 'lost' : shots.length === PENALTY_SHOTS ? 'won' : 'open' }
  },
  extraStake: () => 0,
  isFinished: (s) => s.status !== 'open',
  payout: (s) => (s.status === 'won' ? payoutFor(s.stake, penaltyMult(s.level, goalsOf(s))) : 0),
  multiplier: (s) => (s.status === 'won' ? penaltyMult(s.level, goalsOf(s)) : 0),
  publicView(s): PenaltyView {
    const goals = goalsOf(s)
    return {
      level: s.level,
      shots: s.shots,
      goals,
      status: s.status,
      mult: penaltyMult(s.level, goals),
      nextMult: goals < PENALTY_SHOTS ? penaltyMult(s.level, goals + 1) : null,
    }
  },
}
