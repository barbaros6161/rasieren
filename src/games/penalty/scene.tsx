import type { CSSProperties } from 'react'
import type { Shot } from './engine.ts'

/** Dauer des laufenden Ballflugs */
export type Flight = { ms: number } | null

/** Maße der Szene: 340 × 226, Tor von x 20 bis 320 und y 14 bis 150 */
export const ZONE_LABEL = ['Links oben', 'Links unten', 'Mitte', 'Rechts oben', 'Rechts unten'] as const
/** Mittelpunkte der Zonen */
export const ZONE_POINT = [[70, 49], [70, 113], [170, 82], [270, 49], [270, 113]] as const
/** Flächen der Zonen: x, y, Breite, Höhe */
export const ZONE_BOX = [[23, 17, 97, 65], [23, 84, 97, 65], [122, 17, 96, 132], [220, 17, 97, 65], [220, 84, 97, 65]] as const
/** Haltung des Torwarts je Zone: Verschiebung aus der Mitte und Drehung */
const POSE = [[-98, -24, -62], [-98, 26, -97], [0, -8, 0], [98, -24, 62], [98, 26, 97]] as const
/** Ausgangsstellung des Torwarts und seiner Schatten, je nach Zahl der gedeckten Zonen */
const FAN = [[0], [-11, 13], [0, 24, -24], [-12, 12, -36, 36]] as const
const SPOT = [170, 200, 1] as const
/** Wohin gehaltene Bälle abprallen, je Zone */
const REBOUND = [[88, 190, 0.92], [72, 192, 0.92], [252, 190, 0.92], [252, 190, 0.92], [268, 192, 0.92]] as const

/** Abstrakter Torwart, Körpermitte im Ursprung, rund 104 hoch */
export const KeeperShape = () => (
  <>
    <path d="m-9 20-8 27M9 20l8 27" stroke="#3a4b5a" strokeWidth="10" strokeLinecap="round" />
    <path d="M-20 49h10M10 49h10" stroke="#a9b7c4" strokeWidth="6" strokeLinecap="round" />
    <path d="M-13-13-27-36M13-13l14-23" stroke="#6d8294" strokeWidth="9" strokeLinecap="round" />
    <path d="M-17-19H9l8 8-4 35h-26z" fill="#8ea3b5" />
    <path d="M-17-19H9l8 8h-33z" fill="#c9d6e0" />
    <path d="m-15.500-2 31.500-4-.900 8-29.700 4z" fill="#2f7f9f" />
    <circle cy="-31" r="10" fill="#dfe9f1" />
    <path d="M-9.500-34h19v5h-19z" fill="#3a4b5a" />
    <path d="M-37-50h12l5 5v12h-17zM37-50H25l-5 5v12h17z" fill="#7fd4f5" />
    <path d="M-37-50h12l5 5h-17zM37-50H25l-5 5h17z" fill="#d6f4ff" />
  </>
)

/** Ball mit eigenem Muster: schräge Schnitte statt Fünfecke */
export const BallShape = () => (
  <>
    <circle r="15" fill="#eef4f8" />
    <path d="M-15 0A15 15 0 0 0 12 9C3 13-9 9-15 0z" fill="#b4c3cf" />
    <path d="M-10-11 1-2l12-6M1-2v16.500M-14.500 4 1-2" stroke="#2c3b48" strokeWidth="2.600" strokeLinecap="round" fill="none" />
    <circle cx="1" cy="-2" r="4.200" fill="#2c3b48" />
  </>
)

const Goal = () => (
  <>
    <defs>
      <pattern id="penalty-netz" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <path d="M0 0h13M0 0v13" stroke="#6f8596" strokeWidth="1" opacity=".5" fill="none" />
      </pattern>
      <linearGradient id="penalty-rasen" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1f4034" />
        <stop offset="1" stopColor="#12241f" />
      </linearGradient>
    </defs>
    <path d="M0 146h340v80H0z" fill="url(#penalty-rasen)" />
    <path d="M0 160h340v14H0zM0 192h340v18H0z" fill="#fff" opacity=".03" />
    <path d="M20 14h300v136H20z" fill="#0c1218" />
    <path d="M20 14h300v136H20z" fill="url(#penalty-netz)" />
    <path d="M0 150h340" stroke="#9fb5ab" strokeWidth="2" opacity=".55" />
  </>
)

const Frame = () => (
  <>
    <path d="M20 152V14h300v138" stroke="#6d7c8a" strokeWidth="8" fill="none" />
    <path d="M18.500 152V12.500h303V152" stroke="#eef4f8" strokeWidth="3.500" fill="none" />
  </>
)

interface SceneProps {
  /** Letzter oder gerade laufender Schuss */
  shot: Shot | null
  flight: Flight
  /** Zahl der gedeckten Zonen */
  keepers: number
}

type Place = readonly [x: number, y: number, scale: number]
const placeStyle = ([x, y, scale]: Place): string => `translate(${x}px, ${y}px) scale(${scale})`
const panel = (zone: number, inset = 0): string => {
  const [x, y, w, h] = ZONE_BOX[zone]!
  return `M${x + inset} ${y + inset}h${w - 12 - inset * 2}l12 12v${h - 12 - inset * 2}h${inset * 2 - w}z`
}

export function Scene({ shot, flight, keepers }: SceneProps) {
  const done = shot !== null && flight === null
  const saved = done && !shot.goal
  const aim: Place = shot ? [...ZONE_POINT[shot.zone]!, 0.8] : SPOT
  // Gehaltene Bälle prallen ins Feld zurück
  const from = saved ? aim : SPOT
  const to = saved ? REBOUND[shot.zone]! : aim
  return (
    <svg className={`penalty-bild ${flight ? 'fliegt' : ''}`} style={{ '--flug': `${flight?.ms ?? 390}ms` } as CSSProperties} viewBox="0 0 340 226" aria-hidden="true">
      <Goal />
      {done && shot.covered.map((z) => <path key={z} className="penalty-gedeckt" d={panel(z)} />)}
      {done && <path className={`penalty-ziel ${shot.goal ? 'tor' : 'gehalten'}`} d={panel(shot.zone, 1.5)} />}
      {/* Jede gedeckte Zone bekommt eine Figur: der Torwart und seine Schatten. Er selbst kommt zuletzt und liegt oben. */}
      {Array.from({ length: keepers }, (_, i) => {
        const k = keepers - 1 - i
        const [dx, dy, turn] = shot ? POSE[shot.covered[k]!]! : [FAN[keepers - 1]![k]!, 0, 0]
        return (
          <g key={k} className={`penalty-torwart ${k > 0 && !shot ? 'schatten' : ''}`} style={{ transform: `translate(${170 + dx}px, ${98 + dy}px) rotate(${turn}deg)` }}>
            <KeeperShape />
          </g>
        )
      })}
      <Frame />
      {!shot && <ellipse cx={SPOT[0]} cy={SPOT[1] + 14} rx="15" ry="3.500" fill="#07100d" opacity=".6" />}
      <g key={saved ? 'ab' : 'schuss'} className={`penalty-ball ${saved ? 'prallt' : ''}`} style={{ '--start': placeStyle(from), transform: placeStyle(to) } as CSSProperties}>
        <g className="penalty-drall"><BallShape /></g>
      </g>
    </svg>
  )
}

/** Kleines Tor mit markierter Zone */
export const MiniGoal = ({ zone }: { zone: number }) => (
  <svg className="penalty-mini" viewBox="0 0 34 22" aria-hidden="true">
    <path d="M2 21V2h30v19" stroke="currentColor" strokeWidth="2" fill="none" />
    <circle cx={[8, 8, 17, 26, 26][zone]} cy={[8, 16, 12, 8, 16][zone]} r="4" fill="currentColor" />
  </svg>
)
