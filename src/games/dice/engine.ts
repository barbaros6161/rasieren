import { instant, type GameEngine } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'

export interface DiceOptions {
  /** Gewinnchance in Hundertstelprozent, 1 bis 9800 */
  chance: number
  direction: 'under' | 'over'
}
export interface DiceState {
  stake: number
  /** Gezogene Zahl in Hundertsteln, 0 bis 9999 */
  roll: number
  win: boolean
  mult: number
}

export const DICE_MIN = 1
export const DICE_MAX = 9800

/** 99 / Chance, abgerundet auf vier Nachkommastellen */
export const diceMult = (chance: number): number => Number(99_000_000n / BigInt(chance))

export const diceWins = (roll: number, o: DiceOptions): boolean =>
  o.direction === 'under' ? roll < o.chance : roll >= 10_000 - o.chance

/** Erlaubte Gewinnchance, deren Multiplikator der Eingabe am nächsten liegt */
export function chanceForMult(mult: number): number {
  const guess = Math.round(99_000_000 / Math.max(mult, 1))
  let best = Math.min(DICE_MAX, Math.max(DICE_MIN, guess))
  for (let c = best - 2; c <= best + 2; c++) {
    if (c < DICE_MIN || c > DICE_MAX) continue
    if (Math.abs(diceMult(c) - mult) < Math.abs(diceMult(best) - mult)) best = c
  }
  return best
}

export const diceEngine: GameEngine<DiceOptions, DiceState> = {
  ...instant,
  id: 'dice',
  rulesVersion: 1,
  validate: (o) =>
    Number.isInteger(o.chance) && o.chance >= DICE_MIN && o.chance <= DICE_MAX && (o.direction === 'under' || o.direction === 'over')
      ? null
      : 'Die Gewinnchance muss zwischen 0,01 % und 98,00 % liegen.',
  start(o, stake, stream) {
    const roll = stream.nextInt(10_000)
    return { stake, roll, win: diceWins(roll, o), mult: diceMult(o.chance) }
  },
  payout: (s) => (s.win ? payoutFor(s.stake, s.mult) : 0),
  multiplier: (s) => (s.win ? s.mult : 0),
  publicView: (s) => s,
}
