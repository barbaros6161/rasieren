import { LIMITS } from '../../config/limits.ts'
import type { Outcome } from '../rounds/service.ts'

export type Step = { mode: 'reset' } | { mode: 'change'; percent: number }
export interface AutoConfig {
  /** null = bis Stopp */
  rounds: number | null
  onWin: Step
  onLoss: Step
  /** Beträge in Hundertsteln oder null */
  stopProfit: number | null
  stopLoss: number | null
}
export const DEFAULT_AUTO: AutoConfig = { rounds: 10, onWin: { mode: 'reset' }, onLoss: { mode: 'reset' }, stopProfit: null, stopLoss: null }

/** Einsätze einer Runde: ein Wert oder mehrere Wetten */
export type Stakes = Record<string, number>
const total = (s: Stakes): number => Object.values(s).reduce((a, b) => a + b, 0)

/**
 * Ändert alle Einsätze um einen Prozentsatz, je auf 0,01 abgerundet.
 * Das Einsatzfeld (Schlüssel „stake“) fällt nie unter 1,00. Bei Wetten auf einem Tableau bleibt alles
 * unverändert, wenn eine Wette unter 0,01 oder die Summe unter 1,00 fiele, auch bei einer einzelnen Wette.
 */
export function changeStakes(stakes: Stakes, percent: number): Stakes {
  const keys = Object.keys(stakes)
  const next = Object.fromEntries(keys.map((k) => [k, Math.floor((stakes[k]! * (100 + percent)) / 100 + 1e-9)]))
  if ('stake' in next) return { stake: Math.max(LIMITS.minStake, next.stake!) }
  return Object.values(next).some((v) => v < 1) || total(next) < LIMITS.minStake ? stakes : next
}

export type StopReason = 'rounds' | 'profit' | 'loss' | 'max-stake' | 'balance' | 'user' | 'left' | 'error'
export const STOP_TEXT: Record<StopReason, string> = {
  rounds: 'Alle Runden gespielt.',
  profit: 'Gewinngrenze erreicht.',
  loss: 'Verlustgrenze erreicht.',
  'max-stake': 'Der nächste Einsatz läge über dem Höchsteinsatz.',
  balance: 'Das Guthaben reicht nicht mehr.',
  user: 'Serie gestoppt.',
  left: 'Serie gestoppt.',
  error: 'Serie wegen eines Fehlers gestoppt.',
}

export interface AutoProgress {
  played: number
  /** Nettoergebnis seit Start der Serie */
  net: number
}

/** Entscheidet nach einer Runde, wie es weitergeht */
export function afterRound(config: AutoConfig, progress: AutoProgress, outcome: Outcome, current: Stakes, base: Stakes): { stop: StopReason } | { stakes: Stakes } {
  if (config.rounds !== null && progress.played >= config.rounds) return { stop: 'rounds' }
  if (config.stopProfit !== null && progress.net >= config.stopProfit) return { stop: 'profit' }
  if (config.stopLoss !== null && -progress.net >= config.stopLoss) return { stop: 'loss' }
  if (outcome === 'even') return { stakes: current }
  const step = outcome === 'win' ? config.onWin : config.onLoss
  const stakes = step.mode === 'reset' ? base : changeStakes(current, step.percent)
  return total(stakes) > LIMITS.maxStake ? { stop: 'max-stake' } : { stakes }
}
