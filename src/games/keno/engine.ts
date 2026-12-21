import { instant, type GameEngine } from '../../core/engine/types.ts'
import { payoutFor } from '../../core/money/money.ts'
import { KENO_DRAWS, KENO_MAX_PICKS, KENO_NUMBERS, KENO_RISKS, KENO_TABLE, type KenoRisk } from './config.ts'

export interface KenoOptions {
  picks: number[]
  risk: KenoRisk
}
export interface KenoState {
  stake: number
  /** Gezogene Zahlen 1 bis 40 in Ziehreihenfolge */
  drawn: number[]
  hits: number[]
  mult: number
}

export const kenoMult = (risk: KenoRisk, picks: number, hits: number): number => (KENO_TABLE[risk][picks - 1]?.[hits] ?? 0) * 100

export const kenoEngine: GameEngine<KenoOptions, KenoState> = {
  ...instant,
  id: 'keno',
  rulesVersion: 1,
  validate(o) {
    if (!KENO_RISKS.includes(o.risk)) return 'Diese Risikostufe gibt es nicht.'
    if (o.picks.length < 1 || o.picks.length > KENO_MAX_PICKS) return 'Wähle 1 bis 10 Zahlen.'
    const ok = o.picks.every((n) => Number.isInteger(n) && n >= 1 && n <= KENO_NUMBERS) && new Set(o.picks).size === o.picks.length
    return ok ? null : 'Ungültige Auswahl.'
  },
  start(o, stake, stream) {
    const drawn = stream.sample(KENO_NUMBERS, KENO_DRAWS).map((n) => n + 1)
    const hits = drawn.filter((n) => o.picks.includes(n))
    return { stake, drawn, hits, mult: kenoMult(o.risk, o.picks.length, hits.length) }
  },
  payout: (s) => payoutFor(s.stake, s.mult),
  multiplier: (s) => s.mult,
  publicView: (s) => s,
}
