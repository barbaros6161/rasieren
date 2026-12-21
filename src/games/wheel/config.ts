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

/**
 * Feste Reihenfolge: Jeder Wert wird gleichmäßig über das Rad verteilt, seltene Werte zuerst.
 * Das Ergebnis hängt nur von der Tabelle ab und ist damit konstant.
 */
function arrange(parts: readonly Part[], size: number): number[] {
  const ring: (number | null)[] = Array.from({ length: size }, () => null)
  const sorted = [...parts].sort((a, b) => a[1] - b[1] || b[0] - a[0])
  sorted.forEach(([mult, count], group) => {
    for (let i = 0; i < count; i++) {
      let pos = Math.floor((i * size) / count + (group * size) / (count * sorted.length)) % size
      while (ring[pos] !== null) pos = (pos + 1) % size
      ring[pos] = mult
    }
  })
  return ring.map((v) => v ?? 0)
}

const build = (risk: WheelRisk): Record<WheelSegments, readonly number[]> => ({
  10: arrange(WHEEL_PARTS[risk][10], 10),
  20: arrange(WHEEL_PARTS[risk][20], 20),
  30: arrange(WHEEL_PARTS[risk][30], 30),
  50: arrange(WHEEL_PARTS[risk][50], 50),
})

/** Rad im Uhrzeigersinn, Werte in Hundertsteln */
export const WHEEL_RING: Record<WheelRisk, Record<WheelSegments, readonly number[]>> = {
  leicht: build('leicht'),
  mittel: build('mittel'),
  schwer: build('schwer'),
}
