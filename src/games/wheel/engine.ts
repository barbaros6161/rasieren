import { instant, type GameEngine } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'
import { WHEEL_RING, WHEEL_RISKS, WHEEL_SEGMENTS, type WheelRisk, type WheelSegments } from './config.ts'

export interface WheelOptions {
  risk: WheelRisk
  segments: WheelSegments
}
export interface WheelState {
  stake: number
  index: number
  mult: number
}

export const wheelEngine: GameEngine<WheelOptions, WheelState> = {
  ...instant,
  id: 'gluecksrad',
  rulesVersion: 1,
  validate: (o) => (WHEEL_RISKS.includes(o.risk) && WHEEL_SEGMENTS.includes(o.segments) ? null : 'Diese Einstellung gibt es nicht.'),
  start(o, stake, stream) {
    const index = stream.nextInt(o.segments)
    return { stake, index, mult: WHEEL_RING[o.risk][o.segments][index]! * 100 }
  },
  payout: (s) => payoutFor(s.stake, s.mult),
  multiplier: (s) => s.mult,
  publicView: (s) => s,
}
