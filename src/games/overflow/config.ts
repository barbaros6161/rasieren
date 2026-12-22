import type { Level } from '../../core/engine/levels.ts'

/** Chance je Füllung in Prozent, dass die Schale hält. Verbindlich laut Spec 6.13. */
export const OVERFLOW_CHANCES: Record<Level, readonly number[]> = {
  leicht: [95, 92, 88, 84, 79, 74, 68, 62, 55, 48],
  mittel: [85, 78, 71, 64, 57, 50, 43, 36],
  schwer: [60, 52, 45, 38, 32, 26],
  extrem: [10, 8, 6, 5],
}
