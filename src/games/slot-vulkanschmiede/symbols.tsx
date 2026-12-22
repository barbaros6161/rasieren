import type { ComponentType } from 'react'

/** Eigene Symbole im Schein der Glut, 64er Raster. Unten kaltes Eisen, oben Gold, Glut und Funken. */
const Coal = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M10 46 5 31l9-15 16-8 17 4 11 14 2 15-10 12-18 6-15-2z" fill="#454a55" />
    <path d="m14 16 16-8 4 14-13 9H5z" fill="#7d8594" />
    <path d="m30 8 17 4 11 14-16 4-8-8z" fill="#5f6673" />
    <path d="m21 31 13-9 8 8-4 14-14 4z" fill="#353943" />
    <path d="M10 46 5 31h16l3 17-7 9z" fill="#5b626f" />
    <path d="m38 44 22-3-10 12-18 6-8-11z" fill="#272a32" />
    <path d="M31 12l3 10-13 9H9M34 22l8 8 13-3.500M42 30l-4 14 17-2M38 44l-14 4-3-17M24 48l6 8" stroke="#ee4f1c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d="M33.500 20.500l.5 1.500-13 9 3 17 14-4 4-14-8-8" stroke="#ffc069" strokeWidth="1.300" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
)
const Tongs = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M22 3h20l2 13H20z" fill="#e8521c" />
    <path d="M24 5h16l1 7H23z" fill="#ffc069" />
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M44 60c0-14-20-20-24-34-2-7 1-12 5-15" stroke="#5e6875" strokeWidth="7" />
      <path d="M20 60c0-14 20-20 24-34 2-7-1-12-5-15" stroke="#97a3b0" strokeWidth="7" />
      <path d="M18.500 58c1-13 20-20 23.500-33 1.200-5 0-8.500-2-11.500" stroke="#dfe7ee" strokeWidth="2" />
      <path d="M44.500 58c-.5-5-3.500-8.500-7-11.500" stroke="#93a0ad" strokeWidth="2" />
    </g>
    <circle cx="32" cy="38" r="5.500" fill="#3b434d" />
    <circle cx="31.500" cy="37.500" r="3" fill="#cfd9e2" />
  </svg>
)
const Hammer = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <g transform="translate(3.500 3) scale(.91) rotate(42 32 32)">
      <path d="M28 22h8l1.500 42h-11z" fill="#8a4f28" />
      <path d="M28 22h3.500L31 64h-4.500z" fill="#c07c47" />
      <path d="M27.300 48h9.500M27 53h10" stroke="#4b2812" strokeWidth="2.400" />
      <path d="M10 5h36l8 4v12l-8 4H10z" fill="#76828f" />
      <path d="M10 5h36l8 4H10z" fill="#d8e2ea" />
      <path d="M10 19h44v2l-8 4H10z" fill="#4a545f" />
      <path d="M10 5h6v20h-6z" fill="#a5b1bd" />
      <path d="M25.500 5h13v20h-13z" fill="#3f4852" />
      <path d="M25.500 5h13v4h-13z" fill="#93a0ad" />
    </g>
  </svg>
)
const Anvil = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M12 54h40l4 7H8z" fill="#363d47" />
    <path d="M21 37h23c0 8 3 12 9 14v4H11v-4c6-2 10-6 10-14z" fill="#525d6a" />
    <path d="M21 37h8c0 8-3 14-9 18h-9v-4c6-2 10-6 10-14z" fill="#6f7c8a" />
    <path d="M20 19h40v10c-10 0-13 4-15 9H25c-3-7-10-9-22-10 1-5 8-9 17-9z" fill="#5f6b79" />
    <path d="M20 19h40v5H8c3-3 7-5 12-5z" fill="#d3dee7" />
    <path d="M3 28c12 1 19 3 22 10h20c2-5 5-9 15-9v-2c-12 0-16 3-18 7H28C24 29 16 27 4 26z" fill="#3f4853" />
    <path d="M28 12h22l2 7H26z" fill="#ff7a2a" />
    <path d="M30 13.500h17l.7 2.500H29.200z" fill="#ffe2a0" />
    <path d="M23 9l-3-4M39 8V3M55 9l3-4" stroke="#ff9b45" strokeWidth="2.600" strokeLinecap="round" />
  </svg>
)
const Shield = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M32 3c8 5 17 7 25 7 1 24-6 42-25 51C13 52 6 34 7 10c8 0 17-2 25-7z" fill="#a9662d" />
    <path d="M32 3c-8 5-17 7-25 7-.3 8 .3 15 2 21.500L41 7.200C38 6 35 4.800 32 3z" fill="#e3a864" />
    <path d="M32 10c6 3.500 12 5 18.500 5.600C50.500 34 45 47 32 54 19 47 13.500 34 13.500 15.600 20 15 26 13.500 32 10z" fill="#a52c1d" />
    <path d="M32 10c6 3.500 12 5 18.500 5.600C50.500 34 45 47 32 54z" fill="#741a12" />
    <path d="M28.500 12c2.500-1 3.500-2 3.500-2s1 1 3.500 2v14h15.200c-.2 2.500-.6 5-1.200 7H35.500v19c-1 .8-2.200 1.400-3.500 2-1.300-.6-2.500-1.200-3.500-2V33H14.500c-.6-2-1-4.500-1.200-7h15.200z" fill="#c4ccd4" />
    <path d="M32 10v44c1.300-.6 2.500-1.200 3.500-2V33h14c.6-2 1-4.500 1.200-7H35.500V12c-2.500-1-3.500-2-3.500-2z" fill="#828d99" />
    <circle cx="32" cy="29.500" r="8.500" fill="#7c4517" />
    <circle cx="32" cy="29.500" r="6.500" fill="#f0b366" />
    <circle cx="30" cy="27.500" r="2.200" fill="#fff0cf" />
  </svg>
)
const Helm = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M31 13C27 5 34 1 43 2c10 1 16 9 17 22-6-8-14-11-24-8z" fill="#d43a1c" />
    <path d="M36 9c8-3 15 1 19 7" stroke="#ff9a63" strokeWidth="3" strokeLinecap="round" fill="none" />
    <path d="M10 36C10 20 18 11 30 11s22 9 22 25v11L42 60H20L10 47z" fill="#8995a3" />
    <path d="M31 11c12 0 21 9 21 25v11L42 60H31z" fill="#5a6572" />
    <path d="M15 32c0-8 4-14 10-16.500" stroke="#eef4f8" strokeWidth="3.500" strokeLinecap="round" fill="none" />
    <path d="M10 31h42v4c-3 6-9 8-17 8l-4 5-4-5c-8 0-14-2-17-8z" fill="#efb04c" />
    <path d="M10 31h42v3.500H10z" fill="#ffe2a0" />
    <path d="M15 36.500h12c0 0 .5 3-2 3-5 0-8-1-10-3zM47 36.500H35c0 0-.5 3 2 3 5 0 8-1 10-3z" fill="#ff5a1c" />
    <path d="M28.500 11h5v20h-5z" fill="#efb04c" />
    <path d="M28.500 11h2.200v20h-2.200z" fill="#ffe2a0" />
    <path d="M19 47l3 8M25 49l1.500 7M43 47l-3 8M37 49l-1.500 7" stroke="#2a3038" strokeWidth="2.800" strokeLinecap="round" />
  </svg>
)
const Sword = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <g transform="translate(1.500 5) scale(.9) rotate(45 32 32)">
      <path d="M32-14c7 7 9 14 9 20v34H23V6c0-6 2-13 9-20z" fill="#ff5a1c" opacity="0.28" />
      <path d="M32-10c5 6 6.500 11 6.500 16v35h-13V6c0-5 1.500-10 6.500-16z" fill="#ff8a34" />
      <path d="M32-10c5 6 6.500 11 6.500 16v35H32z" fill="#e4541a" />
      <path d="M32-3c2 3 3 6 3 10v34h-6V7c0-4 1-7 3-10z" fill="#ffe7ab" />
      <path d="M32 2v38" stroke="#fffdf2" strokeWidth="2" strokeLinecap="round" />
      <path d="M13 39c5 2 33 2 38 0l2 7c-6 2.500-36 2.500-42 0z" fill="#c78529" />
      <path d="M13 39c5 2 33 2 38 0l.8 3c-6 2-33.600 2-39.600 0z" fill="#ffe08d" />
      <path d="M28 47h8v16h-8z" fill="#7a1d14" />
      <path d="M28 50.500l8 3M28 55.500l8 3" stroke="#e3a43f" strokeWidth="2.200" />
      <circle cx="32" cy="67" r="6" fill="#e0a038" />
      <circle cx="32" cy="67" r="3.200" fill="#ff3d22" />
    </g>
  </svg>
)
const EmberCore = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="31" fill="#ff4a17" opacity="0.16" />
    <circle cx="32" cy="32" r="25" fill="#ff5a1c" opacity="0.42" />
    {[0, 60, 120, 180, 240, 300].map((a) => (
      <g key={a} transform={`rotate(${a} 32 32)`}>
        <path d="M32 1l8 5.500L32 12l-8-5.500z" fill="#59332a" />
        <path d="M32 1l8 5.500-3.500 1L32 4.500l-4.500 3-3.500-1z" fill="#b06a4e" />
      </g>
    ))}
    <path d="m32 11 18.200 10.500v21L32 53 13.800 42.500v-21z" fill="#ff8a1f" />
    <path d="m32 11 18.200 10.500-6.200 3.600L32 18z" fill="#ffc64a" />
    <path d="M32 11 13.800 21.500l6.200 3.600L32 18z" fill="#ffe071" />
    <path d="M50.200 21.500v21L44 39V25z" fill="#f4711c" />
    <path d="M50.200 42.500 32 53v-7l12-7z" fill="#d9430f" />
    <path d="M32 53 13.800 42.500 20 39l12 7z" fill="#f0641a" />
    <path d="m32 18 12 7v14l-12 7-12-7V25z" fill="#ffd95e" />
    <path d="M32 32 20 25l12-7z" fill="#fffdf0" />
    <path d="M32 32V18l12 7z" fill="#fff2b0" />
    <path d="M32 32 20 39V25z" fill="#ffe98c" />
    <path d="M32 32l12-7v14z" fill="#ffc64a" />
    <path d="M32 32l12 7-12 7z" fill="#ffa02e" />
    <path d="M50 10l1.300 3.200L54.500 14.500l-3.200 1.300L50 19l-1.300-3.200-3.200-1.300 3.200-1.300z" fill="#fff" />
  </svg>
)
const Spark = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="22" fill="#5fc4ff" opacity="0.22" />
    <path d="m50 14-9.500 13.500L50 50 34 41 14 50l9-16L14 14l17 9z" fill="#2f8fd6" />
    <path d="M32 0c2 17 9 27 32 32-23 5-30 15-32 32C30 47 23 37 0 32 23 27 30 17 32 0z" fill="#8bdcff" />
    <path d="M32 11c1.500 11 7 18 21 21-14 3-19.500 10-21 21-1.500-11-7-18-21-21 14-3 19.500-10 21-21z" fill="#fff" />
    <circle cx="32" cy="32" r="6" fill="#fff6d0" />
    <path d="M54 8h.1M9 9h.1M56 54h.1M9 56h.1" stroke="#bfeeff" strokeWidth="5" strokeLinecap="round" />
  </svg>
)
/** Der Rahmen .schmiede-ruf leuchtet auf, wenn die Walze stehen bleibt */
export const Forge = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M22 1h20v11H22z" fill="#6b5a55" />
    <path d="M22 1h20v4H22z" fill="#a08c84" />
    <path d="M24 11h16l18 14v36H6V25z" fill="#7d6a64" />
    <path d="M24 11h8v50H6V25z" fill="#978179" />
    <path d="M3 22h58v7H3z" fill="#c7a55f" />
    <path d="M3 22h58v2.800H3z" fill="#ffe3a3" />
    <path d="M8 38h6M8 47h6M50 38h6M50 47h6M27 16.500h10" stroke="#574843" strokeWidth="2.400" strokeLinecap="round" />
    <path d="M14 56V46c0-9 8-14 18-14s18 5 18 14v10z" fill="#260a05" />
    <path d="M17 56c-3-9 3-12 5-19 4 3 4 6 5 8 2-3 2-7 6-11 2 5 4 7 5 11 2-2 2-4 4-6 3 6 7 9 4 17z" fill="#ff5a17" />
    <path d="M22 56c-2-6 2-8 3-12 3 2 3 5 4 6 2-2 2-5 4-8 2 4 3 5 4 8 1-1 2-2 2-3 3 4 3 6 2 9z" fill="#ffb02e" />
    <path d="M28 56c-1-4 2-5 4-9 2 4 5 5 4 9z" fill="#fff3bf" />
    <path d="M3 55h58v7H3z" fill="#57443d" />
    <path d="M3 55h58v2.500H3z" fill="#a08c84" />
    <path className="schmiede-ruf" d="M24 .5h16v11l22 13v38H2v-38l22-13z" fill="none" stroke="#ffd98a" strokeWidth="3" strokeLinejoin="round" opacity="0" />
  </svg>
)

export const FORGE_SYMBOLS: readonly ComponentType[] = [Coal, Tongs, Hammer, Anvil, Shield, Helm, Sword, EmberCore, Spark, Forge]
