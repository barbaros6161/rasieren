/** Beträge sind immer Ganzzahlen in Hundertsteln, Multiplikatoren in Zehntausendsteln. */
const chanceDigits = new Intl.NumberFormat('de-DE', { maximumSignificantDigits: 3 })
/** Chance von 0 bis 1 als Prozentangabe */
export const formatChance = (p: number): string => `${chanceDigits.format(p * 100)} %`

export const E4 = 10_000

const amountFormat = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 123456 → "1.234,56" */
export function formatAmount(units: number): string {
  return amountFormat.format(units / 100)
}

/** Mit Vorzeichen, für Nettoergebnisse */
export function formatSigned(units: number): string {
  if (units === 0) return formatAmount(0)
  return `${units > 0 ? '+' : '−'}${formatAmount(Math.abs(units))}`
}

const compactFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })

/** Für enge Stellen: ab einer Million abgekürzt */
export function formatCompact(units: number): string {
  const value = units / 100
  if (value >= 1e12) return `${compactFormat.format(Math.floor(value / 1e11) / 10)} Bio.`
  if (value >= 1e9) return `${compactFormat.format(Math.floor(value / 1e8) / 10)} Mrd.`
  if (value >= 1e7) return `${compactFormat.format(Math.floor(value / 1e5) / 10)} Mio.`
  return formatAmount(units)
}

const multFormat = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})

/** 13200 → "1,32×" */
export function formatMult(multE4: number): string {
  return `${multFormat.format(multE4 / E4)}×`
}

/** Auszahlung nach Spec 5.3: floor(einsatz × multiplikator / 10000) */
export function payoutFor(stake: number, multE4: number): number {
  return Number((BigInt(stake) * BigInt(multE4)) / 10_000n)
}

/** Anzeigewert für Runden mit mehreren Wetten */
export function effectiveMult(payout: number, stake: number): number {
  if (stake <= 0) return 0
  return Number((BigInt(payout) * 10_000n) / BigInt(stake))
}

/**
 * Liest eine deutsche oder englische Betragseingabe. Komma ist immer Dezimaltrenner.
 * Ein Punkt gilt als Tausenderpunkt, wenn er sauber Dreiergruppen trennt ("1.000"), sonst als
 * Dezimaltrenner ("1.5"). Weitere Nachkommastellen werden abgeschnitten.
 */
export function parseDecimal(input: string, digits = 2): number | null {
  let s = input.replace(/[\s×x]/g, '')
  if (s === '') return null
  if (s.includes(',')) {
    if (s.includes('.') && s.lastIndexOf('.') > s.indexOf(',')) s = s.replace(/,/g, '')
    else s = s.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s) && !s.startsWith('0')) {
    s = s.replace(/\./g, '')
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null
  const [whole = '', frac = ''] = s.split('.')
  const units = Number((whole || '0') + frac.slice(0, digits).padEnd(digits, '0'))
  // Zu große Werte bleiben groß, damit Eingabefelder sie auf ihre Obergrenze setzen
  return Math.min(units, Number.MAX_SAFE_INTEGER)
}

/** Für Eingabefelder: ohne Tausenderpunkte, damit das Bearbeiten nicht springt */
export function toInput(units: number, digits = 2): string {
  if (digits === 0) return String(units)
  const base = 10 ** digits
  const whole = Math.floor(units / base)
  const frac = String(units % base).padStart(digits, '0')
  return `${whole},${frac}`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
