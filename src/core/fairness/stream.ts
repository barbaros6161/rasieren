import { hmac } from '@noble/hashes/hmac.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'

const TWO32 = 2 ** 32

/** Fortlaufender Zufallsstrom einer Runde. Gleiche Eingaben ergeben immer dieselbe Folge. */
export class FairStream {
  private block = 0
  private buf: number[] = []
  private readonly serverSeed: string // 64 Hex-Zeichen, als UTF-8-Text verwendet
  private readonly clientSeed: string
  private readonly nonce: number

  constructor(serverSeed: string, clientSeed: string, nonce: number) {
    this.serverSeed = serverSeed
    this.clientSeed = clientSeed
    this.nonce = nonce
  }

  nextU32(): number {
    if (this.buf.length === 0) {
      const msg = `${this.clientSeed}:${this.nonce}:${this.block++}`
      const h = hmac(sha256, utf8ToBytes(this.serverSeed), utf8ToBytes(msg))
      const view = new DataView(h.buffer, h.byteOffset, h.byteLength)
      for (let i = 0; i < 8; i++) this.buf.push(view.getUint32(i * 4, false)) // Big Endian
    }
    return this.buf.shift()!
  }

  /** Ganzzahl von 0 bis n - 1 (n < 2^21) */
  nextInt(n: number): number {
    return Math.floor((this.nextU32() * n) / TWO32)
  }

  /** Zieht k verschiedene Zahlen aus 0..n-1 (Fisher-Yates, nur die ersten k Schritte) */
  sample(n: number, k: number): number[] {
    const a = Array.from({ length: n }, (_, i) => i)
    for (let i = 0; i < k; i++) {
      const j = i + this.nextInt(n - i)
      const t = a[i]!
      a[i] = a[j]!
      a[j] = t
    }
    return a.slice(0, k)
  }
}

/** Schnittstelle, die auch Tests und Simulationen bedienen können */
export type RandomSource = Pick<FairStream, 'nextU32' | 'nextInt' | 'sample'>

/** Limbo und Crash: Ergebnis in Hundertsteln, z. B. 253 = 2,53x */
export function limboHundredths(u32: number): number {
  const h = Math.floor((99 * TWO32) / (TWO32 - u32))
  return Math.min(100_000_000, Math.max(100, h))
}

export function sha256Hex(text: string): string {
  return bytesToHex(sha256(utf8ToBytes(text)))
}

/** Zufällige Hex-Zeichen. Bewusst ohne crypto.randomUUID, das ohne HTTPS fehlt. */
export function randomHex(bytes: number): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(bytes)))
}
