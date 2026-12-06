export type Box = { x: number; y: number; w: number; h: number }

export type Sight = { level: number; box: Box | null; width: number; height: number }

const WIDTH = 160
const MIN_AREA = 12

const isLampColor = (r: number, g: number, b: number) => {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const c = max - min
  if (max < 100 || c < 0.4 * max || b === max) return false
  const hue = max === r ? (60 * (g - b)) / c : 60 * ((b - r) / c + 2)
  return hue >= 38 && hue <= 80
}

export function analyze(data: Uint8ClampedArray, width: number, height: number): Sight {
  const n = width * height
  const mask = new Uint8Array(n)
  for (let i = 0; i < n; i++) mask[i] = isLampColor(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) ? 1 : 0
  const queue = new Int32Array(n)
  let level = 0
  let best: Box | null = null
  let bestArea = 0
  for (let s = 0; s < n; s++) {
    if (mask[s] !== 1) continue
    mask[s] = 2
    let head = 0
    let tail = 0
    queue[tail++] = s
    let x0 = width
    let y0 = height
    let x1 = 0
    let y1 = 0
    while (head < tail) {
      const p = queue[head++]
      const x = p % width
      const y = (p - x) / width
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
      const next = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, y > 0 ? p - width : -1, y < height - 1 ? p + width : -1]
      for (const q of next) {
        if (q >= 0 && mask[q] === 1) {
          mask[q] = 2
          queue[tail++] = q
        }
      }
    }
    const area = tail
    const w = x1 - x0 + 1
    const h = y1 - y0 + 1
    const ratio = h / w
    if (area < MIN_AREA || ratio < 0.5 || ratio > 2.5) continue
    level += area
    if (area > bestArea) {
      bestArea = area
      best = { x: x0, y: y0, w, h }
    }
  }
  return { level, box: best, width, height }
}

export class LampFinder {
  private canvas = document.createElement('canvas')
  private ctx = this.canvas.getContext('2d', { willReadFrequently: true })

  see(video: HTMLVideoElement): Sight | null {
    const vw = video.videoWidth
    const vh = video.videoHeight
    const ctx = this.ctx
    if (!vw || !vh || !ctx) return null
    const w = WIDTH
    const h = Math.round((WIDTH * vh) / vw)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
    ctx.drawImage(video, 0, 0, w, h)
    return analyze(ctx.getImageData(0, 0, w, h).data, w, h)
  }
}
