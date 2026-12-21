import type { Level } from '../../core/engine/levels.ts'

export type PlinkoRows = 8 | 12 | 16
export const PLINKO_ROWS: readonly PlinkoRows[] = [8, 12, 16]

/** Multiplikatoren in Hundertsteln, von der Mitte (Abstand 0) nach außen. Verbindlich laut Spec 6.5. */
export const PLINKO_TABLE: Record<PlinkoRows, Record<Level, readonly number[]>> = {
  8: {
    leicht: [60, 80, 131, 240, 500],
    mittel: [45, 65, 123, 350, 1200],
    schwer: [25, 40, 109, 460, 2800],
    extrem: [10, 15, 67, 450, 6000],
  },
  12: {
    leicht: [60, 75, 107, 170, 280, 490, 900],
    mittel: [40, 55, 96, 200, 470, 1200, 3500],
    schwer: [21, 30, 64, 185, 680, 3000, 16000],
    extrem: [10, 15, 22, 85, 490, 4500, 70000],
  },
  16: {
    leicht: [61, 70, 99, 140, 210, 330, 530, 880, 1500],
    mittel: [35, 45, 81, 150, 300, 680, 1600, 4100, 11000],
    schwer: [20, 25, 51, 110, 300, 1000, 3900, 17000, 90000],
    extrem: [10, 10, 24, 50, 160, 760, 5000, 46000, 600000],
  },
}
