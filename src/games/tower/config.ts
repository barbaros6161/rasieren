import type { Level } from '../../core/engine/levels.ts'

export const TOWER_FLOORS = 10
export const TOWER_RULES: Record<Level, { fields: number; safe: number }> = {
  leicht: { fields: 4, safe: 3 },
  mittel: { fields: 3, safe: 2 },
  schwer: { fields: 2, safe: 1 },
  extrem: { fields: 4, safe: 1 },
}
