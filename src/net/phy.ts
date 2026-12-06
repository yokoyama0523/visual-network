import { bitsOf, fromBits } from './bytes'

export const RATE = 5

const T = 1000 / RATE
const END = 8
const GAP = 2
const MAX = 64
const QUIET = 8
const SYNC = [1, 0, 1, 0, 1, 0, 1, 1]

export const START = [...Array<number>(QUIET).fill(0), ...SYNC]

export class Transmitter {
  lit = false
  index = -1
  private bits: number[] = []
  private t0 = 0

  get busy() {
    return this.bits.length > 0
  }

  send(bytes: number[], now: number) {
    this.bits = [...START, ...bytes.flatMap(bitsOf)]
    for (let i = 0; i < END + GAP; i++) this.bits.push(0)
    this.t0 = now
  }

  tick(now: number) {
    const k = Math.floor((now - this.t0) / T)
    if (k >= this.bits.length) {
      this.bits = []
      this.lit = false
      this.index = -1
      return
    }
    this.lit = this.bits[k] === 1
    this.index = k
  }
}

type Slot = { sum: number; n: number; near: number; nearD: number }

const fresh = (): Slot => ({ sum: 0, n: 0, near: 0, nearD: Infinity })

export class Receiver {
  bit = 0
  partial: number[] = []
  bytes: number[] = []
  messages: number[][] = []
  private hi = 0
  private lo = 0
  private lastT = 0
  private reading = false
  private prevBit = 1
  private te = 0
  private k = 0
  private slot: Slot = fresh()
  private since = 0
  private jitter = 0
  private prevLevel = 0
  private doubt = 0
  private synced = false
  private lastBit = 0
  private dark = 0

  reset() {
    this.since = 0
    this.reading = false
    this.partial = []
    this.prevBit = 1
    this.bit = 0
  }

  push(t: number, level: number) {
    const step = Math.abs(level - this.prevLevel)
    this.prevLevel = level
    if (!this.since) this.since = t
    if (t - this.since < 2000) {
      this.hi = level
      this.lo = level
      this.jitter += (step - this.jitter) * 0.1
      this.lastT = t
      this.dark = t
      return
    }
    const decay = 1 - Math.exp(-(t - this.lastT) / 5000)
    this.hi = level > this.hi ? level : this.hi + (level - this.hi) * decay
    this.lo = level < this.lo ? level : this.lo + (level - this.lo) * decay
    const range = this.hi - this.lo
    const v = range >= 10 && range >= 6 * this.jitter ? (level - this.lo) / range : 0
    const bit = v > 0.5 ? 1 : 0
    this.bit = bit
    if (bit === 0 && this.prevBit === 1) this.dark = (this.lastT + t) / 2
    if (this.reading) this.read(t, v, bit)
    const quiet = t - this.dark >= (QUIET - 0.5) * T
    if (!this.reading && this.prevBit === 0 && bit === 1 && t - this.lastT < T && quiet) {
      this.reading = true
      this.te = (this.lastT + t) / 2
      this.k = 0
      this.doubt = 0
      this.synced = false
      this.lastBit = 0
      this.slot = fresh()
      this.partial = []
      this.bytes = []
      this.read(t, v, bit)
    } else if (!this.reading) {
      this.jitter += (Math.min(step, range) - this.jitter) * 0.1
    }
    this.prevBit = bit
    this.lastT = t
  }

  private read(t: number, v: number, bit: number) {
    if (bit !== this.prevBit && t - this.te > 0.5 * T) {
      const edge = (this.lastT + t) / 2
      const err = edge - (this.te + Math.round((edge - this.te) / T) * T)
      if (Math.abs(err) < 0.4 * T) this.te += err * 0.5
    }
    while (this.reading && t >= this.te + (this.k + 0.8) * T) this.decide()
    if (!this.reading) return
    const pos = (t - this.te) / T - this.k
    if (pos < 0 || pos >= 1) return
    const d = Math.abs(pos - 0.5)
    if (d < this.slot.nearD) {
      this.slot.near = v
      this.slot.nearD = d
    }
    if (d <= 0.3) {
      this.slot.sum += v
      this.slot.n++
    }
  }

  private decide() {
    const s = this.slot
    const mean = s.n ? s.sum / s.n : s.nearD < Infinity ? s.near : 0
    const unclear = mean > 0.35 && mean < 0.65
    this.doubt = unclear ? this.doubt + 1 : 0
    const b = (unclear ? s.near : mean) > 0.5 ? 1 : 0
    if (this.doubt >= 2) {
      this.abort()
    } else if (!this.synced) {
      const repeat = this.k > 0 && b === this.lastBit
      if (this.k === 0 && b === 0) this.abort()
      else if (repeat && b === 1 && this.k >= 5) this.synced = true
      else if (repeat || this.k >= SYNC.length + 4) this.abort()
      this.lastBit = b
    } else {
      this.partial = [...this.partial, b]
      if (this.partial.length === 8) {
        const byte = fromBits(this.partial)
        this.partial = []
        if (byte === 0) this.finish()
        else {
          this.bytes = [...this.bytes, byte]
          if (this.bytes.length >= MAX) this.finish()
        }
      }
    }
    this.k++
    this.slot = fresh()
  }

  private abort() {
    this.bytes = []
    this.partial = []
    this.reading = false
  }

  private finish() {
    if (this.bytes.length) this.messages = [this.bytes, ...this.messages]
    this.bytes = []
    this.partial = []
    this.reading = false
  }
}
