/** Technische Grenzen, alle Beträge in Hundertsteln. Keine Spielbremsen. */
export const LIMITS = {
  minStake: 100,
  maxStake: 10_000_000,
  minTopUp: 100,
  maxBalance: 1_000_000_000_000_000,
  maxProfiles: 10,
  maxNameLength: 20,
  /** So viele abgeschlossene Runden bleiben mindestens im Detail erhalten */
  keepRounds: 10_000,
  pruneBlock: 500,
  maxAutoRounds: 10_000,
  plinkoBalls: 20,
} as const
