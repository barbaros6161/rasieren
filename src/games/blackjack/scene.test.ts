import { describe, expect, it } from 'vitest'
import type { RandomSource } from '../../core/fairness/stream.ts'
import { blackjackEngine as engine, type BlackjackAction, type BlackjackView } from './engine.ts'
import { LIMIT, storyboard, TURBO_LIMIT } from './scene.ts'

const fast: RandomSource = {
  nextU32: () => Math.floor(Math.random() * 2 ** 32),
  nextInt: (n) => Math.floor(Math.random() * n),
  sample: () => [],
}
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!

describe('Ablauf der Animation', () => {
  it('zeigt am Ende alle Karten, deckt nie zu früh auf und hält die Zeitgrenzen ein', () => {
    for (let i = 0; i < 4000; i++) {
      const seats = Array.from({ length: 1 + (i % 5) }, () => 1000)
      const turbo = i % 3 === 0
      let state = engine.start({ seats }, 0, fast)
      let turn = { seat: 0, hand: 0 }
      let action: BlackjackAction | null = null
      for (;;) {
        const view = engine.publicView(state) as BlackjackView
        const steps = storyboard(view, action, turn, turbo)
        expect(steps.reduce((a, s) => a + s.ms, 0)).toBeLessThanOrEqual((turbo ? TURBO_LIMIT : LIMIT) + 0.001)
        const last = steps.at(-1)
        if (last) {
          expect(last.scene.hands).toEqual(view.seats.map((s) => s.hands.map((h) => h.cards.length)))
          expect(last.scene.dealer).toBe(view.dealer.length)
          expect(last.scene.open).toBe(view.phase === 'done')
        }
        // Mehr als die offene Karte des Dealers gibt es erst zu sehen, wenn alle eigenen Karten liegen
        for (const { scene } of steps) if (scene.open || scene.dealer > 2) expect(scene).toMatchObject({ stage: 'dealer', hands: last!.scene.hands })
        if (view.phase === 'done') break
        turn = { seat: view.seat, hand: view.hand }
        const options: BlackjackAction[] = view.phase === 'insurance'
          ? [{ type: 'insurance', take: true }, { type: 'insurance', take: false }]
          : [{ type: 'hit' }, { type: 'stand' }, ...(view.can.double ? [{ type: 'double' } as const] : []), ...(view.can.split ? [{ type: 'split' } as const] : [])]
        action = pick(options)
        state = engine.act(state, action, fast)
      }
    }
  })
})
