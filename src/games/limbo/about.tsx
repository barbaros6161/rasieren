export const Art = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true">
    <path d="M18 74h84" stroke="#3a4653" strokeWidth="3" />
    <path d="M18 34h84" stroke="#7fd4f5" strokeWidth="2.500" strokeDasharray="6 5" />
    <path d="M30 74V58h12v16zM48 74V48h12v26zM66 74V30h12v44zM84 74V16h12v58z" fill="#55697b" />
    <path d="M66 34V30h12v4zM84 34V16h12v18z" fill="#dfe9f1" />
    <path d="m84 16 6-7 6 7z" fill="#7fd4f5" />
  </svg>
)

export const Rules = () => (
  <ul className="regeln">
    <li>Du setzt ein Ziel zwischen 1,01× und 1.000.000×.</li>
    <li>Die App zieht sofort einen Multiplikator. Ist er mindestens so hoch wie dein Ziel, bekommst du dein Ziel ausgezahlt.</li>
    <li>Die Chance ist 99 % geteilt durch das Ziel. Bei 2,00× sind das 49,50 %.</li>
    <li>Ein höheres Ergebnis als das Ziel zahlt nicht mehr aus.</li>
  </ul>
)
