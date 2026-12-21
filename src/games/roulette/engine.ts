import { instant, type GameEngine } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'

export interface RouletteOptions {
  /** Wettschlüssel → Einsatz in Hundertsteln */
  bets: Record<string, number>
}
export interface RouletteState {
  number: number
  payout: number
  wins: string[]
}
export interface BetInfo {
  label: string
  numbers: readonly number[]
  /** Auszahlung inklusive Einsatz */
  pays: number
}

export const RED: ReadonlySet<number> = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])
export const colorOf = (n: number): 'null' | 'rot' | 'schwarz' => (n === 0 ? 'null' : RED.has(n) ? 'rot' : 'schwarz')
/** Reihenfolge der Zahlen auf einem europäischen Rad */
export const WHEEL_ORDER: readonly number[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
]

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i)

function buildBets(): Map<string, BetInfo> {
  const bets = new Map<string, BetInfo>()
  const add = (key: string, label: string, numbers: number[]): void => void bets.set(key, { label, numbers, pays: 36 / numbers.length })
  for (const n of range(0, 36)) add(`n${n}`, `Zahl ${n}`, [n])
  for (const n of range(1, 36)) {
    if (n % 3 !== 0) add(`split:${n}-${n + 1}`, `Split ${n}/${n + 1}`, [n, n + 1])
    if (n <= 33) add(`split:${n}-${n + 3}`, `Split ${n}/${n + 3}`, [n, n + 3])
    if (n <= 32 && n % 3 !== 0) add(`ecke:${n}`, `Ecke ${n}/${n + 1}/${n + 3}/${n + 4}`, [n, n + 1, n + 3, n + 4])
    if (n % 3 === 1) add(`reihe:${n}`, `Reihe ${n}–${n + 2}`, range(n, n + 2))
    if (n % 3 === 1 && n <= 31) add(`doppel:${n}`, `Doppelreihe ${n}–${n + 5}`, range(n, n + 5))
  }
  for (const n of [1, 2, 3]) add(`split:0-${n}`, `Split 0/${n}`, [0, n])
  add('trio:0-1-2', 'Dreier 0/1/2', [0, 1, 2])
  add('trio:0-2-3', 'Dreier 0/2/3', [0, 2, 3])
  add('vier:0', 'Vierer 0/1/2/3', [0, 1, 2, 3])
  for (const i of [1, 2, 3]) {
    add(`dutzend:${i}`, `${i}. Dutzend`, range(12 * i - 11, 12 * i))
    add(`kolonne:${i}`, `${i}. Kolonne`, range(1, 36).filter((n) => n % 3 === i % 3))
  }
  add('rot', 'Rot', range(1, 36).filter((n) => RED.has(n)))
  add('schwarz', 'Schwarz', range(1, 36).filter((n) => !RED.has(n)))
  add('gerade', 'Gerade', range(1, 36).filter((n) => n % 2 === 0))
  add('ungerade', 'Ungerade', range(1, 36).filter((n) => n % 2 === 1))
  add('tief', '1–18', range(1, 18))
  add('hoch', '19–36', range(19, 36))
  return bets
}

/** Alle erlaubten Wetten */
export const ROULETTE_BETS: ReadonlyMap<string, BetInfo> = buildBets()

export const rouletteEngine: GameEngine<RouletteOptions, RouletteState> = {
  ...instant,
  id: 'roulette',
  rulesVersion: 1,
  validate(o) {
    const entries = Object.entries(o.bets)
    if (entries.length === 0) return 'Platziere zuerst eine Wette.'
    return entries.every(([key, stake]) => ROULETTE_BETS.has(key) && Number.isInteger(stake) && stake > 0) ? null : 'Ungültige Wette.'
  },
  stakeOf: (o) => Object.values(o.bets).reduce((a, b) => a + b, 0),
  start(o, _stake, stream) {
    const number = stream.nextInt(37)
    const wins = Object.keys(o.bets).filter((key) => ROULETTE_BETS.get(key)!.numbers.includes(number))
    const payout = wins.reduce((a, key) => a + payoutFor(o.bets[key]!, ROULETTE_BETS.get(key)!.pays * 10_000), 0)
    return { number, wins, payout }
  },
  payout: (s) => s.payout,
  publicView: (s) => s,
}
