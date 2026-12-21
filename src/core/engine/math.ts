/** n über k als exakte Ganzzahl */
export function binomial(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n
  let r = 1n
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i)
  return r
}

/**
 * Multiplikator eines Leiterspiels in Zehntausendsteln. P = num / den ist die Wahrscheinlichkeit,
 * so weit zu kommen. Abgerundet auf zwei Nachkommastellen, exakt ohne Gleitkommazahlen.
 */
export function fairMult(num: bigint, den: bigint): number {
  return Number((99n * den) / num) * 100
}

/** Ordnet einen Zufallswert in Tabellenreihenfolge einem Gewicht zu */
export function pickWeighted(weights: readonly number[], value: number): number {
  let rest = value
  for (let i = 0; i < weights.length; i++) {
    rest -= weights[i]!
    if (rest < 0) return i
  }
  return weights.length - 1
}

export const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0)
