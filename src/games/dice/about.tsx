export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M12 58h96" stroke="#0b0e12" strokeWidth="9" strokeLinecap="round" />
    <path d="M12 58h52" stroke="#7fd4f5" strokeWidth="5" strokeLinecap="round" />
    <path d="M64 58h44" stroke="#3a4653" strokeWidth="5" strokeLinecap="round" />
    <path d="M58 16h30l7 7v23l-7 7H58l-7-7V23z" fill="#dfe9f1" />
    <path d="m51 23 7-7h30l7 7-7 4H58z" fill="#fff" />
    <text x="73" y="45" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="20" fill="#0b0e12">42</text>
    <circle cx="42" cy="58" r="6" fill="#fff" stroke="#2f7f9f" strokeWidth="3" />
    <path d="M12 72h96" stroke="#2b3641" strokeWidth="2" strokeDasharray="1 9.450" strokeLinecap="round" />
  </svg>
)

export const Rules = () => (
  <ul className="regeln">
    <li>Gezogen wird eine Zahl von 0,00 bis 99,99.</li>
    <li>Du wählst die Gewinnchance (0,01 bis 98,00 %) und ob die Zahl darunter oder darüber liegen soll.</li>
    <li>Der Multiplikator ist 99 geteilt durch die Chance. Bei 50 % sind das 1,98×.</li>
    <li>Chance, Multiplikator und Regler hängen zusammen. Änderst du eines, folgen die anderen.</li>
  </ul>
)
