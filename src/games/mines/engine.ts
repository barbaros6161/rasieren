import { binomial, fairMult } from '../../core/engine/math.ts'
import { RuleError, type GameEngine, type LadderStatus } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'

export interface MinesOptions {
  mines: number
}
export type MinesAction = { type: 'open'; index: number } | { type: 'cashout' }
export interface MinesState {
  stake: number
  mines: number
  positions: number[]
  opened: number[]
  status: LadderStatus
}
export interface MinesView {
  mines: number
  opened: number[]
  status: LadderStatus
  mult: number
  nextMult: number | null
  /** Erst nach Rundenende sichtbar */
  positions: number[] | null
}

export const FIELDS = 25

export const minesMult = (mines: number, opened: number): number =>
  opened === 0 ? 0 : fairMult(binomial(FIELDS - mines, opened), binomial(FIELDS, opened))

export const minesEngine: GameEngine<MinesOptions, MinesState, MinesAction> = {
  id: 'mines',
  rulesVersion: 1,
  validate: (o) => (Number.isInteger(o.mines) && o.mines >= 1 && o.mines <= 24 ? null : 'Es sind 1 bis 24 Minen möglich.'),
  start: (o, stake, stream) => ({ stake, mines: o.mines, positions: stream.sample(FIELDS, o.mines), opened: [], status: 'open' }),
  act(s, a) {
    if (s.status !== 'open') throw new RuleError('Diese Runde ist bereits beendet.')
    if (a.type === 'cashout') {
      if (s.opened.length === 0) throw new RuleError('Decke zuerst eine Kachel auf.')
      return { ...s, status: 'won' }
    }
    if (!Number.isInteger(a.index) || a.index < 0 || a.index >= FIELDS || s.opened.includes(a.index))
      throw new RuleError('Diese Kachel ist nicht verfügbar.')
    const opened = [...s.opened, a.index]
    if (s.positions.includes(a.index)) return { ...s, opened, status: 'lost' }
    return { ...s, opened, status: opened.length === FIELDS - s.mines ? 'won' : 'open' }
  },
  extraStake: () => 0,
  isFinished: (s) => s.status !== 'open',
  payout: (s) => (s.status === 'won' ? payoutFor(s.stake, minesMult(s.mines, s.opened.length)) : 0),
  multiplier: (s) => (s.status === 'won' ? minesMult(s.mines, s.opened.length) : 0),
  publicView(s): MinesView {
    const safe = s.status === 'lost' ? s.opened.length - 1 : s.opened.length
    return {
      mines: s.mines,
      opened: s.opened,
      status: s.status,
      mult: minesMult(s.mines, safe),
      nextMult: safe < FIELDS - s.mines ? minesMult(s.mines, safe + 1) : null,
      positions: s.status === 'open' ? null : s.positions,
    }
  },
}
