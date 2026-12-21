export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M16 12v62h90" stroke="#3a4653" strokeWidth="3" fill="none" />
    <path d="M18 72c34-1 54-12 66-50v50z" fill="#7fd4f5" opacity="0.18" />
    <path d="M18 72c34-1 54-12 66-50" stroke="#7fd4f5" strokeWidth="5" strokeLinecap="round" fill="none" />
    <path d="m84 22 4-13 9 5z" fill="#dfe9f1" />
    <path d="m90 34 14-3M92 42l12 6M86 40l5 13" stroke="#ff8a80" strokeWidth="3" strokeLinecap="round" />
  </svg>
)

export const Rules = () => (
  <>
    <ul className="regeln">
      <li>Der Multiplikator steigt ab 1,00×. Nach etwa 12 Sekunden steht er bei 2×, nach etwa 38 Sekunden bei 10×.</li>
      <li>Steigst du rechtzeitig aus, bekommst du den angezeigten Wert. Bricht die Kurve vorher ab, ist der Einsatz weg.</li>
      <li>Der Abbruchpunkt steht vor dem Start fest. Höchster Wert: 1.000.000×.</li>
      <li>Frühester Ausstieg: 1,01×. Der automatische Ausstieg greift auf den Hundertstel genau.</li>
      <li>Läuft gerade eine Runde ohne dich, merkst du deinen Einsatz für die nächste vor. Bis dahin kannst du ihn wieder abwählen.</li>
    </ul>
    <h3>App im Hintergrund</h3>
    <p>Die Runde läuft in Echtzeit weiter, auch wenn du die App verlässt oder das Handy sperrst. Dann zählt nur noch der automatische Ausstieg.</p>
    <h3>Bots</h3>
    <p>Die Mitspieler sind erfunden und mit „Bot“ markiert. Ihre Einsätze und Ausstiege stehen vor dem Start fest und haben keinen Einfluss auf das Ergebnis. In den Einstellungen kannst du sie abschalten, dann startet jede Runde sofort mit deinem Einsatz.</p>
  </>
)
