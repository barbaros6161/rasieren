import { LEVELS, type Level } from '../../core/engine/levels.ts'
import { fairMult } from '../../core/engine/math.ts'
import { RuleError, type GameEngine, type LadderStatus } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'

export interface TowerOptions {
  level: Level
}
export type TowerAction = { type: 'pick'; field: number } | { type: 'cashout' }
export interface TowerState {
  stake: number
  level: Level
  /** Je Etage das besondere Feld: Falle, bei Extrem das sichere Feld */
  marks: number[]
  picks: number[]
  status: LadderStatus
}
export interface TowerView {
  level: Level
  picks: number[]
  status: LadderStatus
  mult: number
  nextMult: number | null
  /** Sichere Felder je Etage, erst nach Rundenende */
  safe: number[][] | null
}

export const TOWER_FLOORS = 10
export const TOWER_RULES: Record<Level, { fields: number; safe: number }> = {
  leicht: { fields: 4, safe: 3 },
  mittel: { fields: 3, safe: 2 },
  schwer: { fields: 2, safe: 1 },
  extrem: { fields: 4, safe: 1 },
}

export const towerMult = (level: Level, floors: number): number => {
  if (floors === 0) return 0
  const { fields, safe } = TOWER_RULES[level]
  return fairMult(BigInt(safe) ** BigInt(floors), BigInt(fields) ** BigInt(floors))
}

export const towerIsSafe = (level: Level, mark: number, field: number): boolean =>
  level === 'extrem' ? field === mark : field !== mark

const climbed = (s: TowerState): number => (s.status === 'lost' ? s.picks.length - 1 : s.picks.length)

export const towerEngine: GameEngine<TowerOptions, TowerState, TowerAction> = {
  id: 'turm',
  rulesVersion: 1,
  validate: (o) => (LEVELS.includes(o.level) ? null : 'Diese Stufe gibt es nicht.'),
  start(o, stake, stream) {
    const { fields } = TOWER_RULES[o.level]
    return { stake, level: o.level, marks: Array.from({ length: TOWER_FLOORS }, () => stream.nextInt(fields)), picks: [], status: 'open' }
  },
  act(s, a) {
    if (s.status !== 'open') throw new RuleError('Diese Runde ist bereits beendet.')
    if (a.type === 'cashout') {
      if (s.picks.length === 0) throw new RuleError('Erklimme zuerst eine Etage.')
      return { ...s, status: 'won' }
    }
    if (!Number.isInteger(a.field) || a.field < 0 || a.field >= TOWER_RULES[s.level].fields) throw new RuleError('Dieses Feld gibt es nicht.')
    const picks = [...s.picks, a.field]
    if (!towerIsSafe(s.level, s.marks[s.picks.length]!, a.field)) return { ...s, picks, status: 'lost' }
    return { ...s, picks, status: picks.length === TOWER_FLOORS ? 'won' : 'open' }
  },
  extraStake: () => 0,
  isFinished: (s) => s.status !== 'open',
  payout: (s) => (s.status === 'won' ? payoutFor(s.stake, towerMult(s.level, s.picks.length)) : 0),
  multiplier: (s) => (s.status === 'won' ? towerMult(s.level, s.picks.length) : 0),
  publicView(s): TowerView {
    const n = climbed(s)
    const { fields } = TOWER_RULES[s.level]
    return {
      level: s.level,
      picks: s.picks,
      status: s.status,
      mult: towerMult(s.level, n),
      nextMult: n < TOWER_FLOORS ? towerMult(s.level, n + 1) : null,
      safe:
        s.status === 'open'
          ? null
          : s.marks.map((m) => Array.from({ length: fields }, (_, f) => f).filter((f) => towerIsSafe(s.level, m, f))),
    }
  },
}
