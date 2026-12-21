import { fairMult } from '../../core/engine/math.ts'
import { RuleError, type GameEngine, type LadderStatus } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'

/** 0 Schere, 1 Stein, 2 Papier */
export type Hand = 0 | 1 | 2
export const HAND_LABEL = ['Schere', 'Stein', 'Papier'] as const
export type RpsOptions = Record<string, never>
export type RpsAction = { type: 'throw'; hand: Hand } | { type: 'cashout' }
export type Duel = { mine: Hand; theirs: Hand; result: 'win' | 'draw' | 'loss' }
export interface RpsState {
  stake: number
  duels: Duel[]
  wins: number
  status: LadderStatus
}
export interface RpsView {
  duels: Duel[]
  wins: number
  status: LadderStatus
  mult: number
  nextMult: number | null
}

export const RPS_MAX_WINS = 20
export const rpsMult = (wins: number): number => (wins === 0 ? 0 : fairMult(1n, 1n << BigInt(wins)))

/** Stein schlägt Schere, Papier schlägt Stein, Schere schlägt Papier */
export const duel = (mine: Hand, theirs: Hand): Duel['result'] =>
  mine === theirs ? 'draw' : (mine + 2) % 3 === theirs ? 'win' : 'loss'

export const rpsEngine: GameEngine<RpsOptions, RpsState, RpsAction> = {
  id: 'schere-stein-papier',
  rulesVersion: 1,
  validate: () => null,
  start: (_o, stake) => ({ stake, duels: [], wins: 0, status: 'open' }),
  act(s, a, stream) {
    if (s.status !== 'open') throw new RuleError('Diese Runde ist bereits beendet.')
    if (a.type === 'cashout') {
      if (s.wins === 0) throw new RuleError('Gewinne zuerst eine Hand.')
      return { ...s, status: 'won' }
    }
    if (![0, 1, 2].includes(a.hand)) throw new RuleError('Diese Hand gibt es nicht.')
    const theirs = stream.nextInt(3) as Hand
    const result = duel(a.hand, theirs)
    const wins = s.wins + (result === 'win' ? 1 : 0)
    return {
      ...s,
      duels: [...s.duels, { mine: a.hand, theirs, result }],
      wins,
      status: result === 'loss' ? 'lost' : wins === RPS_MAX_WINS ? 'won' : 'open',
    }
  },
  extraStake: () => 0,
  isFinished: (s) => s.status !== 'open',
  payout: (s) => (s.status === 'won' ? payoutFor(s.stake, rpsMult(s.wins)) : 0),
  multiplier: (s) => (s.status === 'won' ? rpsMult(s.wins) : 0),
  publicView: (s): RpsView => ({
    duels: s.duels,
    wins: s.wins,
    status: s.status,
    mult: rpsMult(s.wins),
    nextMult: s.wins < RPS_MAX_WINS ? rpsMult(s.wins + 1) : null,
  }),
}
