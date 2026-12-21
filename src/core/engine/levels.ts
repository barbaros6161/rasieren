export type Level = 'leicht' | 'mittel' | 'schwer' | 'extrem'
export const LEVELS: readonly Level[] = ['leicht', 'mittel', 'schwer', 'extrem']
export const LEVEL_LABEL: Record<Level, string> = {
  leicht: 'Leicht',
  mittel: 'Mittel',
  schwer: 'Schwer',
  extrem: 'Extrem',
}
