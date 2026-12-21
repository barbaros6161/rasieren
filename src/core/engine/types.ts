import type { RandomSource } from '../fairness/stream.ts'

export type GameId =
  | 'dice'
  | 'limbo'
  | 'mines'
  | 'plinko'
  | 'keno'
  | 'gluecksrad'
  | 'muenzwurf'
  | 'turm'
  | 'crash'
  | 'schere-stein-papier'
  | 'elfmeter'
  | 'ueberlauf'
  | 'parcours'
  | 'hoeher-tiefer'
  | 'blackjack'
  | 'roulette'
  | 'baccarat'
  | 'nachtgarten'
  | 'tiefsee'
  | 'vulkanschmiede'

/** Reine Spiellogik ohne React, Speicher oder Zeit */
export interface GameEngine<Options, State, Action = never> {
  readonly id: GameId
  /** Steigt, sobald sich Tabellen oder Ziehregeln ändern */
  readonly rulesVersion: number
  /** Prüft Optionen. Gibt eine Fehlermeldung zurück oder null. */
  validate(options: Options): string | null
  /** Nur bei Spielen mit mehreren Wetten: Gesamteinsatz aus den Optionen */
  stakeOf?(options: Options): number
  /** Startet eine Runde. Sofortspiele liefern direkt einen beendeten Zustand. */
  start(options: Options, stake: number, stream: RandomSource): State
  /** Nächster Schritt bei Leiterspielen, Blackjack und Crash. Wirft bei ungültigen Aktionen. */
  act(state: State, action: Action, stream: RandomSource): State
  /** Zusätzlicher Einsatz, den eine Aktion kostet */
  extraStake(state: State, action: Action): number
  isFinished(state: State): boolean
  /** Auszahlung in Hundertsteln */
  payout(state: State): number
  /** Multiplikator in Zehntausendsteln für die Anzeige. Fehlt er, wird er aus Auszahlung und Einsatz berechnet. */
  multiplier?(state: State): number
  /** Zustand ohne verdeckte Informationen, für die Anzeige */
  publicView(state: State): unknown
}

export type AnyEngine = GameEngine<never, never, never>

export type LadderStatus = 'open' | 'won' | 'lost'

export class RuleError extends Error {}

/** Bausteine für Spiele, die nach dem Start sofort beendet sind */
export const instant = {
  act(): never {
    throw new RuleError('Diese Runde ist bereits beendet.')
  },
  extraStake: () => 0,
  isFinished: () => true,
}
