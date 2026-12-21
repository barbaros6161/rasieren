/** Verbindliche Werte laut Spec 7.4. Gewinne in Hundertsteln des Gesamteinsatzes, je Gewinnweg. */
export const S3_SYMBOLS = ['Kohle', 'Zange', 'Hammer', 'Amboss', 'Schild', 'Helm', 'Schwert', 'Glutkern', 'Funke', 'Esse'] as const
export const S3_WEIGHTS: readonly number[] = [29, 28, 27, 26, 24, 22, 20, 15, 4, 5]
export const S3_WILD = 8
export const S3_SCATTER = 9
/** Gewinn für 3, 4 und 5 Walzen */
export const S3_PAY: readonly (readonly number[])[] = [
  [5, 15, 45],
  [5, 15, 45],
  [5, 20, 60],
  [10, 25, 90],
  [10, 35, 120],
  [20, 60, 250],
  [45, 220, 1100],
  [130, 850, 6500],
]
/** Multiplikator der Lawinen im Grundspiel, der letzte Wert gilt weiter */
export const S3_LADDER: readonly number[] = [1, 2, 3, 5, 10]
export const S3_FREE_SPINS = 10
export const S3_RETRIGGER = 5
export const S3_FREE_START = 5
export const S3_FREE_STEP = 2
export const S3_MAX_FREE = 100
/** 10.000× in Hundertsteln */
export const S3_CAP = 1_000_000
