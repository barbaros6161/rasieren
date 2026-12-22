// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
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
