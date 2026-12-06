import { bitsOf, fromBits } from './bytes'

export const RATE = 5

const T = 1000 / RATE
const GAP = 5

export class Transmitter {
  lit = false
  index = -1
  private bits: number[] = []
  private t0 = 0

  get busy() {
    return this.bits.length > 0
  }

  send(bytes: number[], now: number) {
    this.bits = bytes.flatMap((b) => [1, ...bitsOf(b), 0])
    for (let i = 0; i < GAP; i++) this.bits.push(0)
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

const emptySlots = (): Slot[] => Array.from({ length: 10 }, () => ({ sum: 0, n: 0, near: 0, nearD: Infinity }))

export type RxByte = { value: number; ok: boolean }

export class Receiver {
  bit = 0
  partial: number[] = []
  bytes: RxByte[] = []
  messages: RxByte[][] = []
  private hi = 0
  private lo = 0
  private lastT = 0
  private reading = false
  private prevBit = 1
  private te = 0
  private slots: Slot[] = emptySlots()
  private slotBits: number[] = []
  private lastEnd = 0
  private since = 0

  reset() {
    this.since = 0
    this.reading = false
    this.partial = []
    this.prevBit = 1
    this.bit = 0
  }

  push(t: number, level: number) {
    if (!this.since) this.since = t
    if (t - this.since < 2000) {
      this.hi = level
      this.lo = level
      this.lastT = t
      return
    }
    if (this.lastT > 0) {
      const k = 1 - Math.exp(-(t - this.lastT) / 30000)
      this.hi = level > this.hi ? level : this.hi + (level - this.hi) * k
      this.lo = level < this.lo ? level : this.lo + (level - this.lo) * k
    } else {
      this.hi = level
      this.lo = level
    }
    const range = this.hi - this.lo
    const v = range >= 40 ? (level - this.lo) / range : 0
    const bit = v > 0.5 ? 1 : 0
    this.bit = bit
    if (this.reading) {
      this.collect(t, v)
      this.emit(t)
    }
    if (!this.reading) {
      if (this.bytes.length && t - this.lastEnd > 2.5 * T) {
        this.messages = [this.bytes, ...this.messages]
        this.bytes = []
      }
      if (this.prevBit === 0 && bit === 1 && this.lastT > 0 && t - this.lastT < T) {
        this.reading = true
        this.te = (this.lastT + t) / 2
        this.slots = emptySlots()
        this.slotBits = []
        this.partial = []
        this.collect(t, v)
      }
    }
    this.prevBit = bit
    this.lastT = t
  }

  private collect(t: number, v: number) {
    const pos = (t - this.te) / T
    const k = Math.floor(pos)
    if (k < 0 || k >= 10) return
    const slot = this.slots[k]
    const d = Math.abs(pos - k - 0.5)
    if (d < slot.nearD) {
      slot.near = v
      slot.nearD = d
    }
    if (d <= 0.3) {
      slot.sum += v
      slot.n++
    }
  }

  private emit(t: number) {
    const due = (i: number) => this.te + (i + (i === 9 ? 0.6 : 0.8)) * T
    while (this.reading && this.slotBits.length < 10 && t >= due(this.slotBits.length)) {
      const i = this.slotBits.length
      const slot = this.slots[i]
      const value = slot.n ? slot.sum / slot.n : slot.nearD < Infinity ? slot.near : 0
      const b = value > 0.5 ? 1 : 0
      this.slotBits.push(b)
      if (i === 0 && b === 0) {
        this.reading = false
        this.partial = []
      } else if (i >= 1 && i <= 8) {
        this.partial = [...this.partial, b]
      }
    }
    if (this.reading && this.slotBits.length === 10) {
      this.bytes = [...this.bytes, { value: fromBits(this.partial), ok: this.slotBits[9] === 0 }]
      this.reading = false
      this.lastEnd = this.te + 10 * T
      this.partial = []
    }
  }
}
