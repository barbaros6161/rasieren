/** Alle Klänge entstehen live aus Tongeneratoren und Rauschen. Es gibt keine Audiodateien. */
export type Sfx = 'bet' | 'reveal' | 'tick' | 'win1' | 'win2' | 'win3' | 'loss' | 'cash' | 'reel' | 'topup' | 'crash'
export type MusicTheme = 'nachtgarten' | 'tiefsee' | 'vulkanschmiede'

let ctx: AudioContext | null = null
let effects: GainNode | null = null
let music: GainNode | null = null
let noise: AudioBuffer | null = null
let volumes = { effects: 0.7, music: 0 }
let playing: { theme: MusicTheme; stop: () => void } | null = null
let wantedTheme: MusicTheme | null = null

function setup(): AudioContext | null {
  if (ctx) return ctx
  if (typeof AudioContext === 'undefined') return null
  ctx = new AudioContext()
  effects = ctx.createGain()
  music = ctx.createGain()
  const limiter = ctx.createDynamicsCompressor()
  effects.connect(limiter)
  music.connect(limiter)
  limiter.connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  applyVolumes()
  return ctx
}

function applyVolumes(): void {
  if (!ctx) return
  effects!.gain.setTargetAtTime(volumes.effects * 0.5, ctx.currentTime, 0.02)
  music!.gain.setTargetAtTime(volumes.music * 0.35, ctx.currentTime, 0.2)
}

/** Im Hintergrund bleibt es still, auch am PC */
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ctx?.suspend().catch(() => undefined) // scheitert harmlos, wenn die Seite gerade verlassen wird
    else if (ctx) unlockAudio()
  })

/** iOS erlaubt Ton erst nach der ersten Berührung */
export function unlockAudio(): void {
  const audio = setup()
  if (audio && audio.state !== 'running') void audio.resume().then(() => wantedTheme && startMusic(wantedTheme), () => undefined)
}

export function setVolumes(next: { effects: number; music: number }): void {
  volumes = next
  applyVolumes()
  if (next.music > 0 && wantedTheme && !playing) startMusic(wantedTheme)
  if (next.music === 0) endMusic()
}

interface Tone {
  f: number
  to?: number
  at?: number
  len: number
  gain?: number
  type?: OscillatorType
}

function tone({ f, to, at = 0, len, gain = 0.3, type = 'triangle' }: Tone): void {
  const start = ctx!.currentTime + at
  const osc = ctx!.createOscillator()
  const env = ctx!.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(f, start)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + len)
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(gain, start + 0.008)
  env.gain.exponentialRampToValueAtTime(0.0001, start + len)
  osc.connect(env).connect(effects!)
  osc.start(start)
  osc.stop(start + len + 0.02)
}

/** Kurzes, gefiltertes Rauschen: das metallische Wischen einer Klinge */
function swish(from: number, to: number, len: number, gain: number, at = 0): void {
  const start = ctx!.currentTime + at
  const src = ctx!.createBufferSource()
  src.buffer = noise
  const filter = ctx!.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 4
  filter.frequency.setValueAtTime(from, start)
  filter.frequency.exponentialRampToValueAtTime(to, start + len)
  const env = ctx!.createGain()
  env.gain.setValueAtTime(gain, start)
  env.gain.exponentialRampToValueAtTime(0.0001, start + len)
  src.connect(filter).connect(env).connect(effects!)
  src.start(start, Math.random() * 0.5)
  src.stop(start + len)
}

const SOUNDS: Record<Sfx, () => void> = {
  bet: () => {
    swish(1800, 5200, 0.09, 0.35)
    tone({ f: 190, to: 120, len: 0.07, gain: 0.25, type: 'sine' })
  },
  reveal: () => tone({ f: 620, to: 820, len: 0.09, gain: 0.18 }),
  tick: () => tone({ f: 1500, len: 0.025, gain: 0.08, type: 'square' }),
  win1: () => [523, 659].forEach((f, i) => tone({ f, at: i * 0.07, len: 0.18, gain: 0.22 })),
  win2: () => [523, 659, 784, 1047].forEach((f, i) => tone({ f, at: i * 0.07, len: 0.24, gain: 0.24 })),
  win3: () => {
    ;[392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f, at: i * 0.08, len: 0.42, gain: 0.24 }))
    swish(2000, 9000, 0.7, 0.18, 0.2)
  },
  loss: () => tone({ f: 210, to: 95, len: 0.22, gain: 0.2, type: 'sine' }),
  cash: () => {
    swish(3000, 7500, 0.12, 0.25)
    ;[880, 1320].forEach((f, i) => tone({ f, at: 0.03 + i * 0.06, len: 0.22, gain: 0.2, type: 'sine' }))
  },
  reel: () => tone({ f: 130, to: 80, len: 0.08, gain: 0.35, type: 'sine' }),
  topup: () => [660, 880, 990].forEach((f, i) => tone({ f, at: i * 0.05, len: 0.16, gain: 0.18, type: 'sine' })),
  crash: () => {
    swish(900, 120, 0.45, 0.6)
    tone({ f: 160, to: 45, len: 0.4, gain: 0.35, type: 'sawtooth' })
  },
}

export function play(name: Sfx): void {
  if (!ctx || ctx.state !== 'running' || volumes.effects === 0) return
  SOUNDS[name]()
}

/** Eigene, langsam wandernde Klangflächen: Grundton, Tonvorrat, Tempo, Klangfarbe */
const THEMES: Record<MusicTheme, { root: number; steps: number[]; every: number; type: OscillatorType; cut: number }> = {
  nachtgarten: { root: 146.8, steps: [0, 3, 7, 10, 14, 17], every: 1.6, type: 'triangle', cut: 1400 },
  tiefsee: { root: 98, steps: [0, 5, 7, 12, 14, 19], every: 2.3, type: 'sine', cut: 700 },
  vulkanschmiede: { root: 73.4, steps: [0, 1, 7, 8, 12, 13], every: 1.1, type: 'sawtooth', cut: 420 },
}

function startMusic(theme: MusicTheme): void {
  if (!ctx || ctx.state !== 'running' || volumes.music === 0 || playing?.theme === theme) return
  playing?.stop()
  const t = THEMES[theme]
  const audio = ctx
  const filter = audio.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = t.cut
  const bus = audio.createGain()
  bus.gain.value = 1
  filter.connect(bus).connect(music!)
  const note = (f: number, len: number, gain: number): void => {
    const osc = audio.createOscillator()
    const env = audio.createGain()
    osc.type = t.type
    osc.frequency.value = f
    env.gain.setValueAtTime(0.0001, audio.currentTime)
    env.gain.linearRampToValueAtTime(gain, audio.currentTime + len * 0.35)
    env.gain.linearRampToValueAtTime(0.0001, audio.currentTime + len)
    osc.connect(env).connect(filter)
    osc.start()
    osc.stop(audio.currentTime + len + 0.05)
  }
  let beat = 0
  const pulse = (): void => {
    if (beat % 4 === 0) note(t.root, t.every * 4.4, 0.35)
    note(t.root * 2 ** (t.steps[Math.floor(Math.random() * t.steps.length)]! / 12 + 1), t.every * 1.8, 0.16)
    beat++
  }
  pulse()
  const timer = setInterval(pulse, t.every * 1000)
  playing = {
    theme,
    stop: () => {
      clearInterval(timer)
      bus.gain.setTargetAtTime(0, audio.currentTime, 0.3)
      setTimeout(() => bus.disconnect(), 2000)
    },
  }
}

function endMusic(): void {
  playing?.stop()
  playing = null
}

/** Hintergrundschleife eines Slots; null beendet sie */
export function setMusic(theme: MusicTheme | null): void {
  wantedTheme = theme
  if (theme) startMusic(theme)
  else endMusic()
}
