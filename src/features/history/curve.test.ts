import { describe, expect, it } from 'vitest'
import type { DailyStat, Round } from '../../core/storage/db.ts'
import { buildCurve, dayStart, niceTicks } from './curve.ts'

const now = new Date(2026, 11, 22, 15, 0).getTime()
const day = (date: string, wagered: number, paid: number): DailyStat => ({ profileId: 'p', date, gameId: 'dice', rounds: 1, wagered, paid, maxWin: 0, maxMultiplier: 0 })
const round = (hour: number, stake: number, payout: number): Round =>
  ({ time: new Date(2026, 11, 22, hour).getTime(), finishedAt: new Date(2026, 11, 22, hour).getTime(), stake, payout }) as Round

describe('Verlaufskurve', () => {
  it('summiert Tage und füllt Lücken', () => {
    const days = [day('2026-12-10', 100, 50), day('2026-12-20', 100, 300), day('2026-12-22', 100, 0)]
    const week = buildCurve('7', days, [], now)
    expect(week).toHaveLength(8)
    expect(week[0]!.net).toBe(0)
    expect(week.at(-1)).toEqual({ time: dayStart(now), net: 100 })
    const all = buildCurve('alle', days, [], now)
    expect(all).toHaveLength(14)
    expect(all.at(-1)!.net).toBe(50)
  })

  it('zählt am Höchstguthaben nur, was gutgeschrieben wurde', () => {
    const capped = { ...round(10, 100, 500), credited: 150 }
    const points = buildCurve('heute', [day('2026-12-22', 200, 200)], [capped, round(12, 100, 50)], now)
    expect(points.map((p) => p.net)).toEqual([0, 50, 0, 0])
  })

  it('überspringt bei der Zeitumstellung keinen Tag', () => {
    const spring = new Date(2026, 3, 2, 12).getTime()
    const points = buildCurve('30', [day('2026-03-29', 100, 0), day('2026-04-02', 0, 70)], [], spring)
    expect(points).toHaveLength(31)
    expect(new Set(points.map((p) => new Date(p.time).toDateString())).size).toBe(31)
    expect(points.at(-1)!.net).toBe(-30)
  })

  it('beginnt heute bei der Differenz zur Tagessumme, wenn Runden gelöscht sind', () => {
    const points = buildCurve('heute', [day('2026-12-22', 1000, 400)], [round(10, 100, 0), round(12, 100, 300)], now)
    expect(points.map((p) => p.net)).toEqual([-700, -800, -600, -600])
  })

  it('wählt Achsenwerte mit Null', () => {
    expect(niceTicks(-120, 340)).toContain(0)
    const ticks = niceTicks(-50_000, 0)
    expect(ticks[0]).toBeLessThanOrEqual(-50_000)
    expect(ticks.length).toBeLessThan(8)
  })
})
