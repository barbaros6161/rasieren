import { useImperativeHandle, useRef, type ReactNode, type Ref } from 'react'
import { play } from '../../core/audio/audio.ts'
import type { Clock } from '../shared/clock.ts'
import { colorOf, WHEEL_ORDER } from './engine.ts'

export interface WheelHandle {
  spin: (number: number, clock: Clock) => Promise<void>
}

const STEP = 360 / WHEEL_ORDER.length
const point = (r: number, degrees: number): string => `${(r * Math.sin((degrees * Math.PI) / 180)).toFixed(3)} ${(-r * Math.cos((degrees * Math.PI) / 180)).toFixed(3)}`
/** Ringstück einer Zahl, nach oben zeigend */
const sector = (inner: number, outer: number): string =>
  `M${point(outer, -STEP / 2)}A${outer} ${outer} 0 0 1 ${point(outer, STEP / 2)}L${point(inner, STEP / 2)}A${inner} ${inner} 0 0 0 ${point(inner, -STEP / 2)}Z`
const NUMBERS = sector(62, 80)
const POCKETS = sector(48, 62)
const FILL = { null: '#1f7354', rot: '#b23a44', schwarz: '#222c36' }
const DEEP = { null: '#124534', rot: '#6f222a', schwarz: '#12181e' }
/** Bahnhalbmesser der Kugel: außen auf der Laufbahn, am Ende im Fach */
const TRACK = 86
const POCKET = 54

/** Europäisches Rad. Der Innenteil dreht sich, die Kugel läuft dagegen und fällt ins Fach der gezogenen Zahl. */
export function Wheel({ ref, children }: { ref: Ref<WheelHandle>; children?: ReactNode }) {
  const rotor = useRef<SVGSVGElement>(null)
  const orbit = useRef<HTMLDivElement>(null)
  const ball = useRef<HTMLElement>(null)
  const angle = useRef(0)

  useImperativeHandle(ref, () => ({
    async spin(number, clock) {
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
      const pocket = WHEEL_ORDER.indexOf(number) * STEP
      const start = angle.current
      const turn = calm ? 0 : clock.turbo ? 40 : 210
      const laps = calm ? 0 : clock.turbo ? 300 : 1300
      const clicks = clock.turbo || calm ? [] : [0.12, 0.26, 0.42, 0.6, 0.8, 0.9]
      await clock.tween(1040, 95, (t) => {
        if (!rotor.current || !orbit.current || !ball.current) return
        const s = Math.min(1, t / 0.88)
        const wheel = start + turn * (1 - (1 - t) ** 2)
        const fall = Math.min(1, Math.max(0, (s - 0.5) / 0.3))
        const hop = s > 0.8 ? 7 * Math.sin(((s - 0.8) / 0.2) * Math.PI) : 0
        const radius = calm ? POCKET : TRACK + (POCKET - TRACK) * fall ** 2 + hop
        rotor.current.style.transform = `rotate(${wheel}deg)`
        orbit.current.style.transform = `rotate(${wheel + pocket + laps * (1 - s) ** 2.2}deg)`
        // Die Kugel misst 7,5 % des Rads, Prozente im transform beziehen sich auf sie selbst
        ball.current.style.transform = `translateY(${(-radius / 15) * 100}%)`
        ball.current.style.opacity = calm && t < 1 ? '0' : '1'
        while (clicks.length > 0 && t < 1 && s >= clicks[0]!) {
          clicks.shift()
          play('tick')
        }
      })
      angle.current = (start + turn) % 360
      play('reel')
    },
  }), [])

  return (
    <div className="rl-scheibe">
      <svg className="rl-kranz" viewBox="-100 -100 200 200" aria-hidden="true">
        <defs>
          <linearGradient id="rl-stahl" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e6eef5" />
            <stop offset="0.3" stopColor="#7c8b99" />
            <stop offset="0.55" stopColor="#c5d1dc" />
            <stop offset="1" stopColor="#44525f" />
          </linearGradient>
          <radialGradient id="rl-bahn" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="93">
            <stop offset="0.85" stopColor="#0a0e12" />
            <stop offset="0.94" stopColor="#25303a" />
            <stop offset="1" stopColor="#141b22" />
          </radialGradient>
        </defs>
        <circle r="99.500" fill="url(#rl-stahl)" />
        <circle r="94.500" fill="#0b0e12" />
        <circle r="93" fill="url(#rl-bahn)" />
        {Array.from({ length: 8 }, (_, i) => <path key={i} d="M-1.600-92.500 3-86.500l-1.400 5.500-4.600-6z" fill="url(#rl-stahl)" transform={`rotate(${i * 45 + 22.5})`} />)}
      </svg>
      <svg className="rl-laeufer" viewBox="-100 -100 200 200" aria-hidden="true" ref={rotor}>
        <defs>
          <radialGradient id="rl-kegel" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="48">
            <stop offset="0.72" stopColor="#5a6977" />
            <stop offset="0.98" stopColor="#1a222a" />
          </radialGradient>
        </defs>
        <circle r="81" fill="#c5d1dc" />
        {WHEEL_ORDER.map((n, i) => (
          <g key={n} transform={`rotate(${i * STEP})`}>
            <path d={NUMBERS} fill={FILL[colorOf(n)]} />
            <path d={POCKETS} fill={DEEP[colorOf(n)]} />
            <path d={`M${point(48, STEP / 2)}L${point(80, STEP / 2)}`} stroke="#c5d1dc" strokeWidth="0.700" />
            <text y="-71" textAnchor="middle" dominantBaseline="central" fontSize="10" fill="#fff">{n}</text>
          </g>
        ))}
        <circle r="62" fill="none" stroke="#c5d1dc" strokeWidth="0.800" />
        <circle r="48" fill="url(#rl-kegel)" stroke="#c5d1dc" strokeWidth="0.800" />
        {[0, 1, 2, 3].map((i) => <path key={i} d="M-3.500-47.500h7L2-36h-4z" fill="#dfe9f1" transform={`rotate(${i * 90})`} />)}
      </svg>
      <div className="rl-umlauf" ref={orbit}><i ref={ball} /></div>
      <div className="rl-nabe">{children}</div>
    </div>
  )
}
