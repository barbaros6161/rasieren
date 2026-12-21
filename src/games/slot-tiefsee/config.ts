/** Verbindliche Werte laut Spec 7.3. Gewinne in Hundertsteln des Gesamteinsatzes. */
export const S2_SYMBOLS = ['Koralle', 'Seestern', 'Muschel', 'Krebs', 'Laternenfisch', 'Taucherhelm', 'Tiefseekrake', 'Perle', 'Bullauge'] as const
export const S2_WEIGHTS: readonly number[] = [21, 19, 17, 14, 10, 7, 4, 5, 3]
export const S2_WILD = 7
export const S2_SCATTER = 8
/** Gewinn für 3, 4 und 5 gleiche */
export const S2_PAY: readonly (readonly number[])[] = [
  [40, 140, 400],
  [50, 150, 500],
  [70, 200, 600],
  [100, 300, 1000],
  [150, 500, 1800],
  [250, 1000, 5000],
  [500, 2500, 15000],
]
export const S2_WILD_PAY: readonly number[] = [800, 4000, 30000]
/** Für 3, 4 und mindestens 5 Bullaugen */
export const S2_SCATTER_PAY: readonly number[] = [200, 1000, 5000]
export const S2_FREE_SPINS = 10
export const S2_MULT = 3
export const S2_MAX_FREE = 200
/** Reihe je Walze, 0 = oben */
export const S2_LINES: readonly (readonly number[])[] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0],
]
