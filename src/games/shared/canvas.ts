/** Bilder, über die gemittelt wird, und wie lange sie bei 50 Bildern pro Sekunde höchstens dauern */
const FRAMES = 60
const LONGEST = FRAMES * 20
/** Längere Lücken sind Pausen zwischen zwei Animationen und kein Ruckeln */
const PAUSE = 250

let finest = 3
let count = 0
let since = 0
let last = -Infinity

/**
 * Einmal je gezeichnetem Bild aufrufen. Schafft das Gerät dauerhaft keine 50 Bilder pro Sekunde, wird fortan mit
 * doppelter statt dreifacher Auflösung gezeichnet: weniger als halb so viele Bildpunkte, kaum sichtbar.
 */
export function pace(now: number): void {
  if (now - last > PAUSE) {
    count = 0
    since = now
  } else if (++count === FRAMES) {
    if (now - since > LONGEST) finest = 2
    count = 0
    since = now
  }
  last = now
}

/** Passt die Zeichenfläche an ihre Größe auf dem Bildschirm an und leert sie. null, solange sie nicht zu sehen ist. */
export function clearCanvas(canvas: HTMLCanvasElement): { g: CanvasRenderingContext2D; w: number; h: number } | null {
  const { clientWidth: w, clientHeight: h } = canvas
  if (w === 0) return null
  const ratio = Math.min(devicePixelRatio, finest)
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
  }
  const g = canvas.getContext('2d')!
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  g.clearRect(0, 0, w, h)
  return { g, w, h }
}
