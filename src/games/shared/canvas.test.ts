import { beforeEach, describe, expect, it, vi } from 'vitest'

type Module = typeof import('./canvas.ts')
let m: Module
/** Seitenverhältnis der Bildpunkte, mit dem gerade gezeichnet wird */
const ratio = (): number => {
  const canvas = { clientWidth: 100, clientHeight: 50, width: 0, height: 0, getContext: () => ({ setTransform: vi.fn(), clearRect: vi.fn() }) }
  expect(m.clearCanvas(canvas as unknown as HTMLCanvasElement)).toMatchObject({ w: 100, h: 50 })
  expect(canvas.height * 2).toBe(canvas.width)
  return canvas.width / 100
}
const run = (from: number, frames: number, gap: number): number => {
  for (let i = 0; i < frames; i++) m.pace(from + i * gap)
  return from + frames * gap
}

beforeEach(async () => {
  vi.resetModules()
  vi.stubGlobal('devicePixelRatio', 3)
  m = await import('./canvas.ts')
})

describe('Auflösung der Zeichenflächen', () => {
  it('bleibt bei 60, 120 und genau 50 Bildern pro Sekunde fein', () => {
    let t = run(0, 600, 1000 / 60)
    t = run(t, 600, 1000 / 120)
    run(t, 600, 20)
    expect(ratio()).toBe(3)
  })

  it('sinkt, wenn dauerhaft keine 50 Bilder erreicht werden, und bleibt dann ruhig', () => {
    const t = run(0, 40, 30)
    expect(ratio()).toBe(3)
    run(t, 40, 30)
    expect(ratio()).toBe(2)
    run(t + 5000, 600, 16)
    expect(ratio()).toBe(2)
  })

  it('verzeiht einzelne Hänger und Pausen zwischen den Runden', () => {
    let t = 0
    for (let i = 0; i < 20; i++) t = run(t, 59, 16) + 3000
    for (let i = 0; i < 10; i++) t = run(t, 50, 16) + 80
    expect(ratio()).toBe(3)
  })

  it('zeichnet nie feiner als der Bildschirm', () => {
    vi.stubGlobal('devicePixelRatio', 1)
    expect(ratio()).toBe(1)
  })

  it('zeichnet nichts, solange die Fläche keine Breite hat', () => {
    expect(m.clearCanvas({ clientWidth: 0, clientHeight: 0 } as HTMLCanvasElement)).toBeNull()
  })
})
