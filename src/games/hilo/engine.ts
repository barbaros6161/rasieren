import type { Card } from '../../core/engine/cards.ts'
import { fairMult } from '../../core/engine/math.ts'
import { RuleError, type GameEngine, type LadderStatus } from '../../core/engine/types.ts'
import type { RandomSource } from '../../core/fairness/stream.ts'
import { payoutFor } from '../../core/money/money.ts'

export type HiloOptions = Record<string, never>
export type HiloAction = { type: 'guess'; side: 'a' | 'b' } | { type: 'skip' } | { type: 'cashout' }
export interface HiloStep {
  card: Card
  via: 'start' | 'a' | 'b' | 'skip'
  hit: boolean
}
export interface HiloState {
  stake: number
  steps: HiloStep[]
  skips: number
  hits: number
  /** Gesamtwahrscheinlichkeit als Bruch num / 13^hits */
  num: bigint
  status: LadderStatus
}
export interface HiloChoice {
  label: string
  /** Chance in Dreizehnteln */
  ways: number
  mult: number
}
export interface HiloView {
  steps: HiloStep[]
  skipsLeft: number
  hits: number
  status: LadderStatus
  mult: number
  a: HiloChoice
  b: HiloChoice
}

export const HILO_MAX_SKIPS = 50
export const HILO_LIMIT = 10_000_000_000 // 1.000.000× in Zehntausendsteln

export const hiloMult = (num: bigint, hits: number): number => (hits === 0 ? 0 : fairMult(num, 13n ** BigInt(hits)))

/** Beide Wahlmöglichkeiten zur offenen Karte */
export function hiloChoices(rank: number): { a: { label: string; ways: number }; b: { label: string; ways: number } } {
  if (rank === 1) return { a: { label: 'Höher', ways: 12 }, b: { label: 'Gleich', ways: 1 } }
  if (rank === 13) return { a: { label: 'Tiefer', ways: 12 }, b: { label: 'Gleich', ways: 1 } }
  return { a: { label: 'Höher oder gleich', ways: 14 - rank }, b: { label: 'Tiefer oder gleich', ways: rank } }
}

export function hiloHit(open: number, next: number, side: 'a' | 'b'): boolean {
  if (open === 1) return side === 'a' ? next > 1 : next === 1
  if (open === 13) return side === 'a' ? next < 13 : next === 13
  return side === 'a' ? next >= open : next <= open
}

const draw = (stream: RandomSource): Card => ({ rank: stream.nextInt(13) + 1, suit: stream.nextInt(4) })

export const hiloEngine: GameEngine<HiloOptions, HiloState, HiloAction> = {
  id: 'hoeher-tiefer',
  rulesVersion: 1,
  validate: () => null,
  start: (_o, stake, stream) => ({
    stake,
    steps: [{ card: draw(stream), via: 'start', hit: true }],
    skips: 0,
    hits: 0,
    num: 1n,
    status: 'open',
  }),
  act(s, a, stream) {
    if (s.status !== 'open') throw new RuleError('Diese Runde ist bereits beendet.')
    if (a.type === 'cashout') {
      if (s.hits === 0) throw new RuleError('Tippe zuerst einmal richtig.')
      return { ...s, status: 'won' }
    }
    if (a.type === 'skip') {
      if (s.skips >= HILO_MAX_SKIPS) throw new RuleError('Du hast schon 50-mal übersprungen.')
      return { ...s, skips: s.skips + 1, steps: [...s.steps, { card: draw(stream), via: 'skip', hit: true }] }
    }
    const open = s.steps.at(-1)!.card.rank
    const card = draw(stream)
    const hit = hiloHit(open, card.rank, a.side)
    const steps = [...s.steps, { card, via: a.side, hit }]
    if (!hit) return { ...s, steps, status: 'lost' }
    const num = s.num * BigInt(hiloChoices(open)[a.side].ways)
    const hits = s.hits + 1
    return { ...s, steps, num, hits, status: hiloMult(num, hits) >= HILO_LIMIT ? 'won' : 'open' }
  },
  extraStake: () => 0,
  isFinished: (s) => s.status !== 'open',
  payout: (s) => (s.status === 'won' ? payoutFor(s.stake, hiloMult(s.num, s.hits)) : 0),
  multiplier: (s) => (s.status === 'won' ? hiloMult(s.num, s.hits) : 0),
  publicView(s): HiloView {
    const c = hiloChoices(s.steps.at(-1)!.card.rank)
    const next = (ways: number): number => hiloMult(s.num * BigInt(ways), s.hits + 1)
    return {
      steps: s.steps,
      skipsLeft: HILO_MAX_SKIPS - s.skips,
      hits: s.hits,
      status: s.status,
      mult: hiloMult(s.num, s.hits),
      a: { ...c.a, mult: next(c.a.ways) },
      b: { ...c.b, mult: next(c.b.ways) },
    }
  },
}
