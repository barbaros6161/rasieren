import type { BaccaratBet } from './engine.ts'

export const BACCARAT_BETS: readonly BaccaratBet[] = ['spieler', 'gleich', 'bank']
export const BACCARAT_LABEL: Record<BaccaratBet, string> = { spieler: 'Spieler', bank: 'Bank', gleich: 'Unentschieden' }
/** Auszahlung inklusive Einsatz in Zehntausendsteln */
export const BACCARAT_PAYS: Record<BaccaratBet, number> = { spieler: 20_000, bank: 19_500, gleich: 100_000 }
