export type WheelRisk = 'leicht' | 'mittel' | 'schwer'
export type WheelSegments = 10 | 20 | 30 | 50
export const WHEEL_RISKS: readonly WheelRisk[] = ['leicht', 'mittel', 'schwer']
export const WHEEL_SEGMENTS: readonly WheelSegments[] = [10, 20, 30, 50]

type Part = readonly [mult: number, count: number]

/** [Multiplikator in Hundertsteln, Anzahl]. Verbindlich laut Spec 6.7. */
export const WHEEL_PARTS: Record<WheelRisk, Record<WheelSegments, readonly Part[]>> = {
  leicht: {
    10: [[0, 2], [110, 4], [130, 2], [145, 2]],
    20: [[0, 4], [110, 8], [130, 4], [145, 4]],
    30: [[0, 6], [110, 12], [130, 6], [145, 6]],
    50: [[0, 10], [110, 20], [130, 10], [145, 10]],
  },
  mittel: {
    10: [[0, 5], [150, 2], [190, 1], [200, 1], [300, 1]],
    20: [[0, 11], [150, 4], [180, 1], [200, 3], [600, 1]],
    30: [[0, 18], [150, 6], [200, 4], [270, 1], [1000, 1]],
    50: [[0, 32], [150, 10], [200, 6], [250, 1], [2000, 1]],
  },
  schwer: {
    10: [[0, 9], [990, 1]],
    20: [[0, 19], [1980, 1]],
    30: [[0, 29], [2970, 1]],
    50: [[0, 49], [4950, 1]],
  },
}

const repeat = (part: readonly number[], times: number): number[] => Array.from({ length: times }, () => part).flat()
const single = (size: number, mult: number): number[] => [mult, ...Array.from({ length: size - 1 }, () => 0)]

/**
 * Rad im Uhrzeigersinn, Werte in Hundertsteln. Die Reihenfolge wurde einmal so gesucht, dass gleiche Werte
 * möglichst weit auseinanderliegen: Nullen stehen höchstens zu zweit, alle anderen Werte immer einzeln.
 * Eine Änderung verschiebt die Ergebnisse alter Runden und braucht eine neue rulesVersion.
 */
export const WHEEL_RING: Record<WheelRisk, Record<WheelSegments, readonly number[]>> = {
  leicht: {
    10: repeat([145, 110, 130, 0, 110], 2),
    20: repeat([145, 110, 0, 130, 110], 4),
    30: repeat([145, 110, 0, 110, 130], 6),
    50: repeat([145, 130, 110, 0, 110], 10),
  },
  mittel: {
    10: [300, 0, 150, 0, 200, 0, 190, 0, 150, 0],
    20: [600, 0, 200, 0, 150, 0, 180, 0, 150, 0, 200, 0, 0, 150, 0, 0, 200, 0, 150, 0],
    30: [1000, 0, 150, 0, 200, 0, 0, 150, 0, 0, 200, 0, 150, 0, 270, 0, 0, 150, 0, 200, 0, 0, 150, 0, 0, 200, 0, 150, 0, 0],
    50: [
      2000, 0, 150, 0, 200, 0, 0, 150, 0, 0, 200, 0, 0, 150, 0, 0, 200, 0, 0, 150, 0, 0, 150, 0, 0,
      200, 0, 150, 0, 250, 0, 0, 150, 0, 0, 200, 0, 0, 150, 0, 0, 150, 0, 0, 200, 0, 0, 150, 0, 0,
    ],
  },
  schwer: { 10: single(10, 990), 20: single(20, 1980), 30: single(30, 2970), 50: single(50, 4950) },
}
