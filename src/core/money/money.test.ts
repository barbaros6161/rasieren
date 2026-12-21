import { describe, expect, it } from 'vitest'
import { formatAmount, formatCompact, formatMult, formatSigned, parseDecimal, payoutFor, toInput } from './money.ts'

describe('Beträge', () => {
  it('formatiert deutsch', () => {
    expect(formatAmount(123_456)).toBe('1.234,56')
    expect(formatSigned(-500)).toBe('−5,00')
    expect(formatSigned(500)).toBe('+5,00')
    expect(formatMult(13_200)).toBe('1,32×')
    expect(formatMult(10_102)).toBe('1,0102×')
    expect(formatCompact(1_234_567_890)).toBe('12,3 Mio.')
    expect(toInput(1_005)).toBe('10,05')
  })

  it('liest Komma und Punkt', () => {
    const cases: [string, number | null][] = [
      ['12,5', 1250], ['12.5', 1250], ['1.000', 100_000], ['1.234,56', 123_456], ['1,234.56', 123_456], ['1000000', 100_000_000],
      ['0,1', 10], [',5', 50], ['.5', 50], ['1,999', 199], ['0.125', 12], ['', null], ['abc', null], ['1,2,3', null], ['-5', null], ['1e5', null],
    ]
    for (const [text, want] of cases) expect(parseDecimal(text), text).toBe(want)
  })

  it('rechnet große Auszahlungen ohne Rundungsfehler', () => {
    expect(payoutFor(10_000_000, 130_000_000_000)).toBe(130_000_000_000_000)
    expect(payoutFor(101, 13_200)).toBe(133)
    expect(payoutFor(9_999_999, 10_380_902_400)).toBe(Number((9_999_999n * 10_380_902_400n) / 10_000n))
  })
})
