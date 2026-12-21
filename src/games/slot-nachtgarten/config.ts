/** Verbindliche Werte laut Spec 7.2. Gewinne in Hundertsteln des Gesamteinsatzes. */
export const S1_SYMBOLS = ['Laterne', 'Birne', 'Pflaume', 'Quitte', 'Igel', 'Eule', 'Mond'] as const
export const S1_WEIGHTS: readonly number[] = [30, 24, 18, 12, 8, 5, 3]
export const S1_PAY: readonly number[] = [200, 300, 500, 800, 1500, 4000, 10000]
/** Zwei Laternen auf den ersten beiden Feldern einer Linie */
export const S1_PAIR = 60
/** Reihe je Walze, 0 = oben */
export const S1_LINES: readonly (readonly number[])[] = [
  [1, 1, 1],
  [0, 0, 0],
  [2, 2, 2],
  [0, 1, 2],
  [2, 1, 0],
]
