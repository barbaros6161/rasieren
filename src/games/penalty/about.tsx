import { LEVEL_LABEL, LEVELS } from '../../core/engine/levels.ts'
import { formatMult } from '../../core/money/money.ts'
import { PENALTY_COVERED, PENALTY_SHOTS, PENALTY_ZONES, penaltyMult } from './engine.ts'

export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M12 62h96v20H12z" fill="#2f5c46" />
    <path d="M17 14h86v48H17z" fill="#0f1c1a" />
    <path d="M31 14v48M45 14v48M60 14v48M75 14v48M89 14v48M17 26h86M17 38h86M17 50h86" stroke="#5f7b78" strokeWidth="1" opacity=".55" />
    <path d="M16 64V13h88v51" stroke="#eef4f8" strokeWidth="4" fill="none" />
    <g transform="translate(46 39) rotate(-52)">
      <path d="m-4 10-4 12M4 10l5 11" stroke="#3a4b5a" strokeWidth="5" strokeLinecap="round" />
      <path d="M-6-6-11-18M6-6l5-13" stroke="#6d8294" strokeWidth="5" strokeLinecap="round" />
      <path d="M-8-9h12l4 4-2 16H-6z" fill="#a9bccb" />
      <path d="m-7.300-1 15-2-.400 4-14 2z" fill="#2f7f9f" />
      <circle cy="-15" r="5" fill="#eef4f8" />
      <path d="M-16-26h6l3 3v5h-9zM16-26h-6l-3 3v5h9z" fill="#7fd4f5" />
    </g>
    <g transform="translate(86 29)">
      <circle r="9.500" fill="#eef4f8" />
      <path d="M-9.500 0A9.500 9.500 0 0 0 7.600 5.700C2 8-6 6-9.500 0z" fill="#b4c3cf" />
      <path d="m-6.300-7 7 5.700 7.600-3.800M.6-1.300v10.500M-9 2.500.6-1.300" stroke="#2c3b48" strokeWidth="1.800" strokeLinecap="round" fill="none" />
      <circle cx=".6" cy="-1.300" r="2.700" fill="#2c3b48" />
    </g>
    <path d="M62 76 76 47" stroke="#eef4f8" strokeWidth="2.500" strokeDasharray="1 6" strokeLinecap="round" />
  </svg>
)

/** Fünf Spalten sollen auch bei 360 px ohne Rollen passen */
const CELL = { paddingInline: 4 }
const COVER = LEVELS.map((l) => `${LEVEL_LABEL[l]} ${PENALTY_COVERED[l]}`).join(', ')

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Du hast {PENALTY_SHOTS} Schüsse auf ein Tor mit {PENALTY_ZONES} Zonen. Für jeden Schuss wählst du eine Zone.</li>
      <li>Der Torwart ist so schnell, dass er mehrere Zonen zugleich deckt: {COVER}. Welche es sind, zeigt er erst nach dem Schuss.</li>
      <li>Jedes Tor erhöht den Multiplikator. Hält der Torwart, ist die Runde vorbei und der Einsatz weg.</li>
      <li>Nach jedem Tor kannst du auszahlen. Nach dem {PENALTY_SHOTS}. Tor wird automatisch ausgezahlt.</li>
      <li>Auto: Du planst 1 bis {PENALTY_SHOTS} Zonen, jede auch mehrfach. Sind alle Schüsse im Tor, wird ausgezahlt.</li>
    </ul>
    <div className="rollbar">
      <table className="tabelle" style={{ fontSize: 13 }}>
        <thead>
          <tr><th scope="col" style={CELL}>Tore</th>{LEVELS.map((l) => <th key={l} scope="col" style={CELL}>{LEVEL_LABEL[l]}</th>)}</tr>
        </thead>
        <tbody>
          {Array.from({ length: PENALTY_SHOTS }, (_, i) => (
            <tr key={i}><td style={CELL}>{i + 1}</td>{LEVELS.map((l) => <td key={l} style={CELL}>{formatMult(penaltyMult(l, i + 1))}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  </>
)
