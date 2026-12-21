import { RuleError, type GameEngine, type LadderStatus } from '../../core/engine/types.ts'
import { limboHundredths } from '../../core/fairness/stream.ts'
import { payoutFor } from '../../core/money/money.ts'

export interface CrashOptions {
  /** Automatischer Ausstieg in Hundertsteln oder null */
  auto: number | null
}
/** cashout: Ausstieg beim angezeigten Stand. settle: Die Zeit ist abgelaufen, nur der automatische Ausstieg zählt. */
export type CrashAction = { type: 'cashout'; at: number } | { type: 'settle' }
export interface CrashState {
  stake: number
  auto: number | null
  /** Abbruchpunkt in Hundertsteln */
  crashAt: number
  exit: number | null
  status: LadderStatus
}

export const CRASH_MIN = 101
export const CRASH_MAX = 100_000_000
export const CRASH_RATE = 0.06

/** Stand in Hundertsteln nach t Millisekunden */
export const crashValue = (ms: number): number =>
  Math.min(CRASH_MAX, Math.floor(100 * Math.exp((CRASH_RATE * Math.max(0, ms)) / 1000) + 1e-9))

/** Millisekunden, bis der Stand erreicht ist */
export const crashTime = (hundredths: number): number => (Math.log(hundredths / 100) / CRASH_RATE) * 1000

export const crashEngine: GameEngine<CrashOptions, CrashState, CrashAction> = {
  id: 'crash',
  rulesVersion: 1,
  validate: (o) =>
    o.auto === null || (Number.isInteger(o.auto) && o.auto >= CRASH_MIN && o.auto <= CRASH_MAX)
      ? null
      : 'Der automatische Ausstieg muss zwischen 1,01× und 1.000.000× liegen.',
  start: (o, stake, stream) => ({ stake, auto: o.auto, crashAt: limboHundredths(stream.nextU32()), exit: null, status: 'open' }),
  act(s, a) {
    if (s.status !== 'open') throw new RuleError('Diese Runde ist bereits beendet.')
    if (a.type === 'settle') {
      return s.auto !== null && s.auto <= s.crashAt ? { ...s, exit: s.auto, status: 'won' } : { ...s, status: 'lost' }
    }
    if (!Number.isInteger(a.at) || a.at < CRASH_MIN) throw new RuleError('Der früheste Ausstieg ist bei 1,01×.')
    const at = s.auto === null ? a.at : Math.min(a.at, s.auto)
    return at <= s.crashAt ? { ...s, exit: at, status: 'won' } : { ...s, status: 'lost' }
  },
  extraStake: () => 0,
  isFinished: (s) => s.status !== 'open',
  payout: (s) => (s.exit === null ? 0 : payoutFor(s.stake, s.exit * 100)),
  multiplier: (s) => (s.exit === null ? 0 : s.exit * 100),
  publicView: (s) => ({ auto: s.auto, exit: s.exit, status: s.status, crashAt: s.status === 'open' ? null : s.crashAt }),
}
