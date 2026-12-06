export type Pt = { x: number; y: number }

export type Quad = [Pt, Pt, Pt, Pt]

export const defaultQuad = (): Quad => [
  { x: 0.3, y: 0.3 },
  { x: 0.7, y: 0.3 },
  { x: 0.7, y: 0.7 },
  { x: 0.3, y: 0.7 },
]

const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

const bilerp = (q: Quad, u: number, v: number) => lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), v)

export const innerQuad = (q: Quad): Quad => [bilerp(q, 0.25, 0.25), bilerp(q, 0.75, 0.25), bilerp(q, 0.75, 0.75), bilerp(q, 0.25, 0.75)]

const GRID = 8

export class FrameSampler {
  private canvas = document.createElement('canvas')
  private ctx = this.canvas.getContext('2d', { willReadFrequently: true })

  sample(video: HTMLVideoElement, quad: Quad): number | null {
    const vw = video.videoWidth
    const vh = video.videoHeight
    const ctx = this.ctx
    if (!vw || !vh || !ctx) return null
    const w = 480
    const h = Math.round((480 * vh) / vw)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
    ctx.drawImage(video, 0, 0, w, h)
    const img = ctx.getImageData(0, 0, w, h).data
    let sum = 0
    for (let a = 0; a < GRID; a++) {
      for (let b = 0; b < GRID; b++) {
        const p = bilerp(quad, 0.25 + (0.5 * (a + 0.5)) / GRID, 0.25 + (0.5 * (b + 0.5)) / GRID)
        const x = Math.min(w - 1, Math.max(0, Math.floor(p.x * w)))
        const y = Math.min(h - 1, Math.max(0, Math.floor(p.y * h)))
        const k = (y * w + x) * 4
        sum += 0.299 * img[k] + 0.587 * img[k + 1] + 0.114 * img[k + 2]
      }
    }
    return sum / (GRID * GRID)
  }
}
