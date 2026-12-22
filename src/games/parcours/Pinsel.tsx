import type { Ref } from 'react'

/** Beine der Figur. Die Ansicht schwenkt sie beim Laufen über die beiden Referenzen. */
const Leg = ({ x, y, back, ref }: { x: number; y: number; back?: boolean; ref?: Ref<SVGGElement> }) => (
  <g transform={`translate(${x} ${y})`}>
    <g ref={ref}>
      <path d="M0 0V20" stroke={back ? '#5b6b79' : '#8b9bab'} strokeWidth="5.500" strokeLinecap="round" />
      <path d="M-4 25.500v-4q0-3.500 3.500-3.500h3q6 1 6.500 7.500z" fill={back ? '#3f86a3' : '#7fd4f5'} />
    </g>
  </g>
)

/** „Pinsel“: ein Rasierpinsel mit zwei Beinen. Fußpunkt bei 0/0, Höhe rund 100. */
export const Pinsel = ({ legA, legB, scared = false }: { legA?: Ref<SVGGElement>; legB?: Ref<SVGGElement>; scared?: boolean }) => (
  <g>
    <Leg x={-6} y={-25.500} back ref={legB} />
    <Leg x={5} y={-25.500} ref={legA} />
    {/* Borsten */}
    <path d="M-12-61C-23-74-25-88-17-97Q0-107 17-97C25-88 23-74 12-61z" fill="#e9dcc6" />
    <path d="M-21.300-80Q0-72 21.300-80C19.500-72 16-66 12-61H-12C-16-66-19.500-72-21.300-80z" fill="#8d7458" />
    <path d="M-21.500-79.500Q0-71 21.500-79.500L18.500-71Q0-63-18.500-71z" fill="#2f2a29" />
    <path d="M-10-98C-14-88-13-78-9-66M0-101V-68M10-98C14-88 13-78 9-66" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="1.500" strokeLinecap="round" />
    <path d="M-17-97Q0-107 17-97 8-99-2-98.500T-17-97z" fill="#fff" />
    {/* Griff mit Stahlring */}
    <path d="M-13-56C-18-46-20-36-17-26Q0-20 17-26C20-36 18-46 13-56z" fill="#f3ead8" />
    <path d="M8-56h5c5 10 7 20 4 30-3 1.200-6 2-9 2.500C12-34 12-45 8-56z" fill="#c9b99c" />
    <path d="M-12.500-51c-2.500 6-4 13-3.500 20" fill="none" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" />
    <path d="M-14-63h28v8h-28z" fill="#a9b7c4" />
    <path d="M-14-63h28v2.500h-28z" fill="#f4f8fb" />
    <path d="M6-60.500h8v5.500h-8z" fill="#6d7c8a" />
    {/* Gesicht, leicht in Laufrichtung */}
    <g fill="#17202a">
      <ellipse cx="-3" cy="-42" rx="2.300" ry={scared ? 3.400 : 2.900} />
      <ellipse cx="8" cy="-42" rx="2.300" ry={scared ? 3.400 : 2.900} />
      {scared && <ellipse cx="3" cy="-33" rx="2.600" ry="3.200" />}
    </g>
    {!scared && <path d="M-1.500-34.500q4 3.800 8.500 0" fill="none" stroke="#17202a" strokeWidth="1.800" strokeLinecap="round" />}
    <circle cx="-2.200" cy="-43.200" r="0.900" fill="#fff" /><circle cx="8.800" cy="-43.200" r="0.900" fill="#fff" />
  </g>
)
