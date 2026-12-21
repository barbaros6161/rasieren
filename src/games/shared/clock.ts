/** Zeitgeber einer Animation: lässt sich überspringen und läuft im Turbo stark verkürzt */
export class Clock {
  readonly turbo: boolean
  private done = false
  private wake: (() => void)[] = []

  constructor(turbo: boolean) {
    this.turbo = turbo
  }

  get skipped(): boolean {
    return this.done
  }

  skip(): void {
    this.done = true
    for (const w of this.wake.splice(0)) w()
  }

  /** Ruft frame mit 0 bis 1 auf. Das Ende hängt an der Uhr, nicht an gezeichneten Bildern. */
  async tween(ms: number, turboMs: number, frame: (t: number) => void): Promise<void> {
    const length = this.turbo ? Math.min(ms, turboMs) : ms
    const start = performance.now()
    let running = !this.done && length > 0
    const loop = (now: number): void => {
      if (!running) return
      frame(Math.min(1, Math.max(0, (now - start) / length)))
      requestAnimationFrame(loop)
    }
    if (running) requestAnimationFrame(loop)
    await this.wait(ms, turboMs)
    running = false
    frame(1)
  }

  /** Wartet ms Millisekunden, im Turbo höchstens turboMs, nach dem Überspringen gar nicht */
  wait(ms: number, turboMs = 0): Promise<void> {
    const time = this.turbo ? Math.min(ms, turboMs) : ms
    if (this.done || time <= 0) return Promise.resolve()
    return new Promise((resolve) => {
      const timer = setTimeout(finish, time)
      function finish(): void {
        clearTimeout(timer)
        resolve()
      }
      this.wake.push(finish)
    })
  }
}
