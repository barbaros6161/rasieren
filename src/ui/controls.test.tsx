// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AVATAR_COUNT } from '../config/brand.ts'
import { AVATARS } from './Avatar.tsx'
import { Segmented, StakeField } from './controls.tsx'

afterEach(cleanup)

function Stake({ available = 5_000 }: { available?: number }) {
  const [value, setValue] = useState(1_000)
  return (
    <>
      <StakeField value={value} onChange={setValue} available={available} />
      <output>{value}</output>
    </>
  )
}
const value = (): number => Number(screen.getByRole('status').textContent)

it('hat so viele Avatare, wie der Import erlaubt', () => {
  expect(AVATARS).toHaveLength(AVATAR_COUNT)
})

describe('Einsatzfeld', () => {
  it('nimmt Komma und Punkt an und schneidet nach zwei Stellen ab', async () => {
    const user = userEvent.setup()
    render(<Stake />)
    const input = screen.getByLabelText('Einsatz')
    for (const [typed, expected] of [['2,5', 250], ['2.5', 250], ['1.234,56', 123_456], ['1,999', 199]] as const) {
      await user.clear(input)
      await user.type(input, typed)
      await user.tab()
      expect(value()).toBe(expected)
      expect(input).toHaveProperty('value', `${Math.floor(expected / 100)},${String(expected % 100).padStart(2, '0')}`)
    }
  })

  it('verschluckt keine Ziffer, die vor dem Markieren des Inhalts getippt wurde', async () => {
    const waiting: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (job: FrameRequestCallback) => waiting.push(job))
    try {
      const user = userEvent.setup()
      render(<Stake />)
      const input = screen.getByLabelText<HTMLInputElement>('Einsatz')
      await user.click(input)
      // Ein Tippen direkt nach dem Fokus ersetzt den alten Wert
      input.select()
      await user.keyboard('1')
      expect(waiting.length).toBeGreaterThan(0)
      for (const job of waiting.splice(0)) job(0)
      await user.keyboard('234')
      expect(value()).toBe(123_400)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('markiert beim Antippen den ganzen Inhalt', async () => {
    const user = userEvent.setup()
    render(<Stake />)
    const input = screen.getByLabelText<HTMLInputElement>('Einsatz')
    await user.click(input)
    await vi.waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([0, input.value.length]))
    await user.keyboard('7')
    expect(value()).toBe(700)
  })

  it('hält die Grenzen ein und ignoriert Unsinn', async () => {
    const user = userEvent.setup()
    render(<Stake />)
    const input = screen.getByLabelText('Einsatz')
    await user.clear(input)
    await user.type(input, '0,01')
    expect(value()).toBe(100)
    await user.clear(input)
    await user.type(input, '99999999999999999999')
    expect(value()).toBe(10_000_000)
    await user.tab()
    await user.clear(input)
    await user.type(input, 'abc')
    await user.tab()
    expect(value()).toBe(10_000_000)
  })

  it('stellt beim Leeren den vorigen Einsatz wieder her', async () => {
    const user = userEvent.setup()
    render(<Stake />)
    const input = screen.getByLabelText('Einsatz')
    await user.clear(input)
    await user.type(input, '25')
    expect(value()).toBe(2_500)
    await user.clear(input)
    await user.tab()
    expect(value()).toBe(1_000)
    expect(input).toHaveProperty('value', '10,00')
  })

  it('halbiert, verdoppelt und setzt das Guthaben', async () => {
    const user = userEvent.setup()
    render(<Stake available={4_321} />)
    await user.click(screen.getByLabelText('Einsatz halbieren'))
    expect(value()).toBe(500)
    await user.click(screen.getByLabelText('Einsatz verdoppeln'))
    await user.click(screen.getByLabelText('Einsatz verdoppeln'))
    expect(value()).toBe(2_000)
    await user.click(screen.getByLabelText('Höchster möglicher Einsatz'))
    expect(value()).toBe(4_321)
  })
})

describe('Auswahlleiste', () => {
  it('lässt sich mit Pfeiltasten bedienen', async () => {
    const user = userEvent.setup()
    function Demo() {
      const [v, set] = useState('a')
      return <Segmented label="Stufe" value={v} onChange={set} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />
    }
    render(<Demo />)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'B' }).getAttribute('aria-checked')).toBe('true')
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
  })
})
