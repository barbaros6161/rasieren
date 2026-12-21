import type { ComponentType } from 'react'

/** Eigene Symbole im Mondlicht: klare Umrisse, Lichtkante links oben, 64er Raster */
const Lantern = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M24 13a8 8 0 0 1 16 0" fill="none" stroke="#8fa39a" strokeWidth="3" />
    <path d="M19 15h26l-3 7H22z" fill="#5d7268" />
    <path d="M21 22h22l3 26H18z" fill="#f2c75c" />
    <path d="M27 22h10l1.500 26h-13z" fill="#fff0b8" />
    <path d="M32 29c4 5 4.500 8 0 13-4.500-5-4-8 0-13z" fill="#ec8f3a" />
    <path d="M16 48h32l-3 7H19z" fill="#5d7268" />
    <path d="M21 22 18 48M43 22l3 26" stroke="#5d7268" strokeWidth="2.500" />
  </svg>
)
const Pear = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M33 14c0-5 3-8 7-9" stroke="#7a5b3a" strokeWidth="3.500" strokeLinecap="round" fill="none" />
    <path d="M36 11c5-4 11-3 14 0-4 4-10 4-14 0z" fill="#5fae6e" />
    <path d="M32 13c7 0 8 7 9 13 1.500 7 9 10 9 19 0 9-8 14-18 14S14 54 14 45c0-9 7.500-12 9-19 1-6 2-13 9-13z" fill="#bcd35a" />
    <path d="M29 18c-3 3-2.500 9-5 14-2.500 4.500-6 7-6 13" stroke="#ecf6b0" strokeWidth="4" strokeLinecap="round" fill="none" />
    <path d="M44 42c2 6-1 11-7 13" stroke="#8aa336" strokeWidth="3" strokeLinecap="round" fill="none" />
  </svg>
)
const Plum = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M32 16c0-5 2-9 6-11" stroke="#7a5b3a" strokeWidth="3.500" strokeLinecap="round" fill="none" />
    <path d="M34 12c-6-5-13-4-16 0 5 4 11 4 16 0z" fill="#5fae6e" />
    <path d="M32 16c13-3 21 6 21 19 0 14-9 24-21 24S11 49 11 35c0-13 8-22 21-19z" fill="#7655b8" />
    <path d="M33 17c-5 10-6 27 0 41" stroke="#533591" strokeWidth="3" fill="none" />
    <path d="M18 28c-3 5-2 12 0 16" stroke="#cbb8f2" strokeWidth="4.500" strokeLinecap="round" fill="none" />
  </svg>
)
const Quince = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M32 15V6" stroke="#7a5b3a" strokeWidth="4" strokeLinecap="round" />
    <path d="M33 11c4-6 12-7 17-3-4 6-11 7-17 3z" fill="#5fae6e" />
    <path d="M32 16c4-4 15-3 19 6 4 8 1 13 0 18-2 10-10 19-19 19s-17-9-19-19c-1-5-4-10 0-18 4-9 15-10 19-6z" fill="#e9b83c" />
    <path d="M20 23c-4 4-4 10-2 15" stroke="#fff0b0" strokeWidth="4.500" strokeLinecap="round" fill="none" />
    <path d="M27 58c1-3 9-3 10 0" stroke="#8a6716" strokeWidth="3" strokeLinecap="round" fill="none" />
    <path d="M44 28c3 8 1 16-4 22" stroke="#bd8c1c" strokeWidth="3" strokeLinecap="round" fill="none" />
  </svg>
)
const Hedgehog = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="m8 40 3-9 1-8 7-1 3-8 8 3 6-5 5 6 8-1 1 8 7 4-3 7 3 7-5 5H13z" fill="#7d6650" />
    <path d="m18 34 3-7M27 30l1-8M36 30l1-8M45 33l3-6M24 41l1-6M34 40l1-7" stroke="#c9b292" strokeWidth="2.500" strokeLinecap="round" />
    <path d="M5 43c5-8 15-8 21 0 3 5 0 9-5 9H10c-3 0-6-2-5-9z" fill="#e6cfa8" />
    <circle cx="5.500" cy="44" r="3.200" fill="#22282d" />
    <circle cx="15" cy="42" r="2.300" fill="#22282d" />
    <path d="M18 52v4M27 51v5M41 48v8M50 48v8" stroke="#e6cfa8" strokeWidth="4" strokeLinecap="round" />
  </svg>
)
const Owl = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="m12 9 9 5h22l9-5c2 9 3 18 2 27-1 13-9 21-22 21S11 49 10 36c-1-9 0-18 2-27z" fill="#8c9fae" />
    <path d="M21 36h22c2 11-3 19-11 19s-13-8-11-19z" fill="#dbe6ee" />
    <path d="M26 41l3 3 3-3 3 3 3-3M27 48l2.500 2.500L32 48l2.500 2.500L37 48" stroke="#8c9fae" strokeWidth="2" fill="none" />
    <circle cx="22.500" cy="26" r="9" fill="#f4f9fc" />
    <circle cx="41.500" cy="26" r="9" fill="#f4f9fc" />
    <circle cx="22.500" cy="26" r="4.500" fill="#1d2a33" />
    <circle cx="41.500" cy="26" r="4.500" fill="#1d2a33" />
    <circle cx="24" cy="24.500" r="1.500" fill="#fff" />
    <circle cx="43" cy="24.500" r="1.500" fill="#fff" />
    <path d="m32 29 4 5-4 5-4-5z" fill="#f2b04a" />
  </svg>
)
const Moon = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="27" fill="#39536a" opacity="0.55" />
    <path d="M40 8a25 25 0 1 0 16 35A21 21 0 0 1 40 8z" fill="#f2f7fb" />
    <path d="M27 17a20 20 0 0 0-10 21" stroke="#b9cad8" strokeWidth="3" strokeLinecap="round" fill="none" />
    <circle cx="25" cy="44" r="3.500" fill="#c8d6e1" />
    <circle cx="35" cy="50" r="2.500" fill="#c8d6e1" />
    <path d="m48 16 1.800 4.200L54 22l-4.200 1.800L48 28l-1.800-4.200L42 22l4.200-1.800z" fill="#ffe9a3" />
  </svg>
)

export const GARDEN_SYMBOLS: readonly ComponentType[] = [Lantern, Pear, Plum, Quince, Hedgehog, Owl, Moon]
