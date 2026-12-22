import { localDate, type DailyStat, type Round } from '../../core/storage/db.ts'

export type Range = 'heute' | '7' | '30' | 'alle'
export interface Point {
  /** Millisekunden */
  time: number
  /** Nettoergebnis seit Beginn des Zeitraums in Hundertsteln */
  net: number
}

const DAY = 86_400_000
/** Mitternacht nach lokaler Zeit */
export function dayStart(time: number): number {
  const d = new Date(time)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}
const parseDay = (date: string): number => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y!, m! - 1, d!).getTime()
}

/** Am Höchstguthaben zählt die tatsächliche Gutschrift, wie in der Tagessumme */
const netOf = (r: Round): number => (r.credited ?? r.payout) - r.stake

/** Kurve des Nettoergebnisses. Aufladungen zählen nie mit. */
export function buildCurve(range: Range, days: readonly DailyStat[], today: readonly Round[], now: number): Point[] {
  if (range === 'heute') {
    const start = dayStart(now)
    const date = localDate(now)
    const total = days.filter((d) => d.date === date).reduce((a, d) => a + d.paid - d.wagered, 0)
    // Fehlen schon Detailrunden, beginnt die Kurve bei der Differenz zur Tagessumme
    let net = total - today.reduce((a, r) => a + netOf(r), 0)
    const points: Point[] = [{ time: start, net }]
    for (const r of today) {
      net += netOf(r)
      points.push({ time: r.finishedAt ?? r.time, net })
    }
    if (points.length > 1) points.push({ time: now, net })
    return points
  }
  const byDay = new Map<string, number>()
  for (const d of days) byDay.set(d.date, (byDay.get(d.date) ?? 0) + d.paid - d.wagered)
  const dates = [...byDay.keys()].sort()
  if (dates.length === 0) return []
  const end = dayStart(now)
  const first = range === 'alle' ? parseDay(dates[0]!) : dayStart(end - (Number(range) - 1) * DAY + DAY / 2)
  let net = 0
  const points: Point[] = [{ time: first - DAY, net: 0 }]
  // Zwölf Uhr mittags als Zwischenschritt, damit Zeitumstellungen keinen Tag überspringen
  for (let t = first; t <= end; t = dayStart(t + DAY + DAY / 2)) {
    net += byDay.get(localDate(t)) ?? 0
    points.push({ time: t, net })
  }
  return points
}

/** Runde Achsenwerte, die Null immer enthalten */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const lo = Math.min(0, min)
  const hi = Math.max(0, max)
  const span = hi - lo || 10_000
  const raw = span / count
  const base = Math.max(1, 10 ** Math.floor(Math.log10(raw)))
  // Kleiner als 0,01 KLG wird es nie
  const step = [1, 2, 2.5, 5, 10].map((m) => m * base).find((s) => s >= raw && Number.isInteger(s))!
  const ticks: number[] = []
  for (let i = Math.floor(lo / step); i <= Math.ceil(hi / step); i++) ticks.push(i * step)
  return ticks
}
