import type { Level } from '../../core/engine/levels.ts'

export const PENALTY_SHOTS = 8
export const PENALTY_ZONES = 5
/** Zonen, die der Torwart abdeckt */
export const PENALTY_COVERED: Record<Level, number> = { leicht: 1, mittel: 2, schwer: 3, extrem: 4 }
