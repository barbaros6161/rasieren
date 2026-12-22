import type { ComponentType } from 'react'

/** Eigene Symbole im Licht des Tauchboots, 64er Raster. Je wertvoller, desto mehr Metall, Leuchten und Tiefe. */
const Coral = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M11 60c2-7 8-8 13-8h17c5 0 10 2 12 8z" fill="#3d606a" />
    <path d="M18 55c3-1.500 6-1.500 9-1.500" stroke="#7d9da5" strokeWidth="2.500" strokeLinecap="round" fill="none" />
    <g fill="none" stroke="#c23f5c" strokeLinecap="round">
      <path d="M32 55V13" strokeWidth="9" />
      <path d="M32 50C31 38 17 42 16 28V17M32 45c1-11 15-8 16-20" strokeWidth="8" />
      <path d="M16 32c-6-1-8.500-4-8.500-9M48 29c5-1 8-5 8-11M33 28c5-1 8-5 8-12" strokeWidth="6.500" />
    </g>
    <g fill="none" stroke="#f58b9a" strokeWidth="2.800" strokeLinecap="round">
      <path d="M30.500 48V14M14.500 28V18M46.500 26c0 5-3 7-6 9M39.500 18c0 3-1.500 5-3 6.500" />
    </g>
    <path d="M32 11.500h.1M16 16h.1M48 24h.1M7.500 22h.1M56 17h.1M41 15h.1" stroke="#ffd5d3" strokeWidth="4.500" strokeLinecap="round" />
  </svg>
)
const Starfish = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="m32 12 6.500 13.500 14.500 1.500-10 11 3 14.500-14-7-14 7 3-14.500-10-11 14.500-1.500z" transform="translate(0 2)" fill="#a85c12" stroke="#a85c12" strokeWidth="11" strokeLinejoin="round" />
    <path d="m32 12 6.500 13.500 14.500 1.500-10 11 3 14.500-14-7-14 7 3-14.500-10-11 14.500-1.500z" fill="#eda031" stroke="#eda031" strokeWidth="9" strokeLinejoin="round" />
    <path d="M32 34V12M32 34l20-7M32 34l13.500 18M32 34 18.500 52M32 34l-20-7" stroke="#ffd676" strokeWidth="5" strokeLinecap="round" />
    <path d="M32 34V13M32 34l19-6.500M32 34l12.500 17M32 34 19.500 51M32 34l-19-6.500" stroke="#c9761a" strokeWidth="2.600" strokeLinecap="round" strokeDasharray=".1 5" />
    <circle cx="32" cy="34" r="4.500" fill="#fff0bd" />
  </svg>
)
const Shell = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M22 50h20l5 8H17z" fill="#a4707a" />
    <path d="M24 53h16" stroke="#e9bfc0" strokeWidth="2.500" strokeLinecap="round" />
    <path d="M32 54C16 50 5 39 5 28c0-5 4-8 8-7 0-6 6-10 11-7 2-6 14-6 16 0 5-3 11 1 11 7 4-1 8 2 8 7 0 11-11 22-27 26z" fill="#eccabd" />
    <path d="M32 54c-7-9-12-22-14-33.500C13 23 9 24 5.500 26c-1 12 11 24 26.500 28z" fill="#fbe9dd" />
    <path d="M32 54C22 45 14 34 11 22M32 54c-5-12-8-25-8.500-39M32 54c5-12 8-25 8.500-39M32 54c10-9 18-20 21-32M32 54V10" stroke="#b9767f" strokeWidth="2.600" strokeLinecap="round" fill="none" />
    <path d="M16.500 19.500c1.500-2.500 4-3.200 6-1.500M27.500 13.500c2-2.500 7-2.500 9 0M43 17c2-1.200 4 0 5 2" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" fill="none" />
  </svg>
)
const Crab = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M16 43 6 45M17 48 8 53M21 52l-6 7M48 43l10 2M47 48l9 5M43 52l6 7" stroke="#a62f17" strokeWidth="4" strokeLinecap="round" />
    <path d="M17 37c-6-2-7-8-5-13M47 37c6-2 7-8 5-13" stroke="#c73f1f" strokeWidth="5.500" strokeLinecap="round" fill="none" />
    <path d="M13 27C3 25 1 13 8 5c0 5 2 8 5 9 1-5 4-8 9-8 3 9 0 19-9 21zM51 27c10-2 12-14 5-22 0 5-2 8-5 9-1-5-4-8-9-8-3 9 0 19 9 21z" fill="#ec5a30" />
    <path d="M6 12c-1 5 1 9 4 11M44 10c-1 5 1 9 4 12" stroke="#ffab7d" strokeWidth="2.500" strokeLinecap="round" fill="none" />
    <path d="M27 28v-7M37 28v-7" stroke="#c73f1f" strokeWidth="3.500" />
    <path d="M10 41c0-10 10-15 22-15s22 5 22 15c0 9-11 14-22 14s-22-5-22-14z" fill="#e44e27" />
    <path d="M10 41c0 9 11 14 22 14s22-5 22-14c-5 5-13 7-22 7s-17-2-22-7z" fill="#b53617" />
    <path d="M17 35c4-4 9-5 14-5" stroke="#ffb48a" strokeWidth="3.500" strokeLinecap="round" fill="none" />
    <circle cx="26.500" cy="19" r="4.500" fill="#fff" />
    <circle cx="37.500" cy="19" r="4.500" fill="#fff" />
    <path d="M27.500 19.500h.1M36.500 19.500h.1" stroke="#1a1413" strokeWidth="4.500" strokeLinecap="round" />
    <path d="M27 42c3 2.500 7 2.500 10 0" stroke="#6d1c0b" strokeWidth="2.500" strokeLinecap="round" fill="none" />
  </svg>
)
const Angler = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="13" cy="14" r="12" fill="#e4ff8f" opacity="0.2" />
    <path d="M34 21C33 8 22 3 13 11" stroke="#3fa9a8" strokeWidth="3" strokeLinecap="round" fill="none" />
    <path d="M47 33c4-5 9-8 14-9-2 7-2 14 0 21-6-1-11-4-14-8z" fill="#157077" />
    <path d="M52 32l6-4M52 38l6 3" stroke="#53cfc7" strokeWidth="2" strokeLinecap="round" />
    <path d="M7 36c3-12 14-19 27-18 11 1 18 9 18 18 0 12-10 21-23 21C16 57 8 49 7 36z" fill="#1d8e92" />
    <path d="M8 42c5 9 14 13 23 12 9 0 17-5 20-13 1 9-9 17-22 17C18 58 10 51 8 42z" fill="#0f6068" />
    <path d="M7 36c8-1 17 1 24 6-5 7-14 9-21 6-2-4-3-8-3-12z" fill="#062429" />
    <path d="m10 36 2 6 3.500-5.500zM17.500 37l1.500 6 4-4zM12 49l3-5.500 2.500 5.700zM20 49l2.500-5 2.500 3.500z" fill="#f3fff6" />
    <circle cx="27" cy="29" r="6" fill="#f3f7c4" />
    <circle cx="25.500" cy="29.500" r="3" fill="#0a2326" />
    <path d="M33 45c5-2 9-2 12 0-2 5-7 7-11 5z" fill="#53cfc7" />
    <path d="M16 26c4-4 9-6 14-6" stroke="#8ff2e6" strokeWidth="2.500" strokeLinecap="round" fill="none" />
    <path d="M38 27h.1M43.500 32h.1M39 36h.1M46 38h.1" stroke="#8ffbec" strokeWidth="3.500" strokeLinecap="round" />
    <circle cx="13" cy="14" r="6" fill="#d8f56f" />
    <circle cx="12" cy="13" r="3" fill="#fdffe9" />
  </svg>
)
const Helmet = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M27 3h10v7H27z" fill="#8f5a1b" />
    <path d="M25 3h14v3.500H25z" fill="#f2c164" />
    <path d="M10 30C10 16 19 8 32 8s22 8 22 22c0 7-2 12-5 17H15c-3-5-5-10-5-17z" fill="#d1923a" />
    <path d="M45 12c6 4 9 10 9 18 0 7-2 12-5 17H36c8-7 12-22 9-35z" fill="#99611f" />
    <path d="M16 23c2-5 6-9 11-10.500" stroke="#ffe5a6" strokeWidth="3.500" strokeLinecap="round" fill="none" />
    <path d="M7 23h5v14H7c-3 0-4-14 0-14zM57 23h-5v14h5c3 0 4-14 0-14z" fill="#7c4c14" />
    <path d="M7.500 26v8M56.500 26v8" stroke="#eab654" strokeWidth="2.500" strokeLinecap="round" />
    <path d="M12 47h40l6 11H6z" fill="#b97a2a" />
    <path d="M12 47h40l1.800 3.500H10.200z" fill="#ffdc91" />
    <path d="M13 55h.1M22 55h.1M32 55h.1M42 55h.1M51 55h.1" stroke="#6b3f0d" strokeWidth="4" strokeLinecap="round" />
    <circle cx="32" cy="29" r="15" fill="#7c4c14" />
    <circle cx="32" cy="29" r="13" fill="#ffd27a" />
    <circle cx="32" cy="29" r="10.500" fill="#0b3b47" />
    <path d="M22 26c2-5 6-7.500 10.500-7.500 3 0 5 1 7 2.500-6 1-12 6-14 15-2.500-2-4.200-5.500-3.500-10z" fill="#54d7dc" />
    <path d="M26 25c1-2 3-3.500 5-4" stroke="#eafeff" strokeWidth="2.500" strokeLinecap="round" fill="none" />
    <path d="M32 18.500v21M21.500 29h21" stroke="#d1923a" strokeWidth="2.200" />
  </svg>
)
const Octopus = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="31" r="31" fill="#6ff2e2" opacity="0.08" />
    <circle cx="32" cy="29" r="25" fill="#6ff2e2" opacity="0.1" />
    <g fill="none" stroke="#5f35a5" strokeWidth="6.500" strokeLinecap="round">
      <path d="M20 36c0 9-3 13-9 12-6 0-7-8-1-8M44 36c0 9 3 13 9 12 6 0 7-8 1-8M32 40v18" />
    </g>
    <g fill="none" stroke="#8651d1" strokeWidth="6.500" strokeLinecap="round">
      <path d="M26 39c0 10-1 17-8 19-4 1-7-1-7-4M38 39c0 10 1 17 8 19 4 1 7-1 7-4" />
    </g>
    <path d="M32 4c12 0 20 9 20 20 0 8-3 12-6 17-3 4-25 4-28 0-3-5-6-9-6-17C12 13 20 4 32 4z" fill="#8651d1" />
    <path d="M42 7c6 4 10 10 10 17 0 8-3 12-6 17-2 2.500-8 3.500-14 3.500C44 38 48 22 42 7z" fill="#6337ab" />
    <path d="M18 20c1-6 5-10 11-11" stroke="#d9b9ff" strokeWidth="3.500" strokeLinecap="round" fill="none" />
    <ellipse cx="24" cy="31" rx="6.500" ry="7" fill="#f7fdd6" />
    <ellipse cx="40" cy="31" rx="6.500" ry="7" fill="#f7fdd6" />
    <path d="M20.500 32c2-2.500 5-2.500 7 0-2 2.500-5 2.500-7 0zM36.500 32c2-2.500 5-2.500 7 0-2 2.500-5 2.500-7 0z" fill="#1c0b38" />
    <path d="m17 24 9 2M47 24l-9 2" stroke="#4a2489" strokeWidth="3" strokeLinecap="round" />
    <path d="M32 13h.1M25 16h.1M39 16h.1M32 20.500h.1M11 44h.1M53 44h.1M19 53h.1M45 53h.1M32 49h.1M32 56h.1" stroke="#7dfbe9" strokeWidth="3.800" strokeLinecap="round" />
  </svg>
)
const Pearl = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="27" fill="#a9fff3" opacity="0.18" />
    <path d="m32 0 3 13h-6zM32 64l3-13h-6zM0 32l13-3v6zM64 32l-13-3v6zM9.500 9.500l12 7-5 5zM54.500 54.500l-12-7 5-5zM54.500 9.500l-12 7 5 5zM9.500 54.500l12-7-5-5z" fill="#d6fff8" />
    <circle cx="32" cy="32" r="21.500" fill="#5fd6cf" />
    <circle cx="32" cy="32" r="19.500" fill="#eef6fb" />
    <path d="M48 21c6 12 0 28-15 30.500-9 1.500-16-3-19.500-9.500C28 50 46 41 48 21z" fill="#a9bfd4" />
    <path d="M48.500 24c3 11-2 21-12 24.500 7-6 11-14 12-24.500z" fill="#e9b9cf" />
    <path d="M17 39c4 6 11 9 18 7" stroke="#bdf3ea" strokeWidth="2.500" strokeLinecap="round" fill="none" />
    <ellipse cx="25.500" cy="24" rx="7" ry="5" transform="rotate(-38 25.500 24)" fill="#fff" />
    <circle cx="34.500" cy="18.500" r="1.800" fill="#fff" />
  </svg>
)
/** Der Ring .tiefsee-ruf leuchtet auf, wenn die Walze stehen bleibt */
export const Porthole = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="30" fill="#4f6b78" />
    <path d="M32 2a30 30 0 0 0-26 45L47 6a30 30 0 0 0-15-4z" fill="#8fabb8" />
    <circle cx="32" cy="32" r="22" fill="#2a414c" />
    <circle cx="32" cy="32" r="20.500" fill="#dcebf1" />
    <circle cx="32" cy="32" r="18" fill="#0f8f9d" />
    <path d="M32 14a18 18 0 0 1 16 10L20 45.500A18 18 0 0 1 32 14z" fill="#38d3d6" />
    <path d="M36 14.500A18 18 0 0 1 48 24L20 45.500A18 18 0 0 1 14.500 36z" fill="#a8fbf1" opacity="0.55" />
    <path d="M22 36c4-6 13-6 18 0l5-4v9l-5-4c-5 6-14 6-18-1z" fill="#063741" />
    <circle cx="27" cy="35.500" r="1.500" fill="#e4ff8f" />
    <path d="M18 28c1.500-5 5-8.500 10-10" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
    <path d="M32 6.500h.1M50 14h.1M57.500 32h.1M50 50h.1M32 57.500h.1M14 50h.1M6.500 32h.1M14 14h.1" stroke="#1d2f38" strokeWidth="5.500" strokeLinecap="round" />
    <path d="M31.500 6h.1M49.500 13.500h.1M57 31.500h.1M49.500 49.500h.1M31.500 57h.1M13.500 49.500h.1M6 31.500h.1M13.500 13.500h.1" stroke="#e6f2f7" strokeWidth="2.800" strokeLinecap="round" />
    <circle className="tiefsee-ruf" cx="32" cy="32" r="30.500" fill="none" stroke="#a8fff2" strokeWidth="3" opacity="0" />
  </svg>
)

export const SEA_SYMBOLS: readonly ComponentType[] = [Coral, Starfish, Shell, Crab, Angler, Helmet, Octopus, Pearl, Porthole]
