import { limboHundredths } from '../../core/fairness/stream.ts'

const u32 = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!

/** Für Bots und Runden ohne eigenen Einsatz. Diese verbrauchen keinen Rundenzähler. */
export const randomSourceInt = (n: number): number => Math.floor((u32() / 2 ** 32) * n)
export const randomCrashPoint = (): number => limboHundredths(u32())
