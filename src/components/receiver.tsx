import { useEffect, useRef, useState } from 'react'
import { Bit } from '@/components/bit'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useCamera } from '@/hooks/use-camera'
import { useSize } from '@/hooks/use-size'
import { cn } from '@/lib/utils'
import { bitsOf, charLabel, toText } from '@/net/bytes'
import { defaultQuad, FrameSampler, type Quad } from '@/net/camera'
import { Receiver as Rx, type RxByte } from '@/net/phy'

type View = { bit: number; partial: number[]; bytes: RxByte[]; messages: RxByte[][] }

export function Receiver() {
  const { stream, error } = useCamera()
  const video = useRef<HTMLVideoElement>(null)
  const [box, size] = useSize<HTMLDivElement>()
  const [quad, setQuad] = useState<Quad>(defaultQuad)
  const quadRef = useRef(quad)
  const drag = useRef(-1)
  const [rx] = useState(() => new Rx())
  const [view, setView] = useState<View>({ bit: 0, partial: [], bytes: [], messages: [] })

  useEffect(() => {
    quadRef.current = quad
    rx.reset()
  }, [quad, rx])

  useEffect(() => {
    const el = video.current
    if (!el || !stream) return
    el.srcObject = stream
    const sampler = new FrameSampler()
    let handle = 0
    let stopped = false
    const step = () => {
      if (stopped) return
      const level = sampler.sample(el, quadRef.current)
      if (level !== null) {
        rx.push(performance.now(), level)
        setView({ bit: rx.bit, partial: rx.partial, bytes: rx.bytes, messages: rx.messages })
      }
      handle = el.requestVideoFrameCallback(step)
    }
    handle = el.requestVideoFrameCallback(step)
    return () => {
      stopped = true
      el.cancelVideoFrameCallback(handle)
    }
  }, [stream, rx])

  const toPoint = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    }
  }

  const shown = view.bytes.length ? view.bytes : (view.messages[0] ?? [])
  const text = toText(shown.map((b) => b.value))
  const points = quad.map((p) => `${p.x * size.width},${p.y * size.height}`).join(' ')

  return (
    <div className="grid flex-1 gap-6 p-6 lg:grid-cols-[1fr_28rem]">
      <div className="flex flex-col gap-3">
        {error && (
          <Alert variant="destructive">
            <AlertTitle>カメラ</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div ref={box} className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
          <video ref={video} autoPlay playsInline muted className="absolute inset-0 size-full object-fill" />
          <svg
            className="absolute inset-0 size-full touch-none"
            onPointerDown={(e) => {
              const p = toPoint(e)
              let best = -1
              let bestD = Infinity
              quad.forEach((q, i) => {
                const d = Math.hypot((q.x - p.x) * size.width, (q.y - p.y) * size.height)
                if (d < bestD) {
                  best = i
                  bestD = d
                }
              })
              if (bestD > 40) return
              drag.current = best
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (drag.current < 0) return
              const p = toPoint(e)
              const i = drag.current
              setQuad((q) => q.map((c, j) => (j === i ? p : c)) as Quad)
            }}
            onPointerUp={() => {
              drag.current = -1
            }}
          >
            <polygon points={points} className="fill-none stroke-white stroke-2" />
            {quad.map((p, i) => (
              <circle
                key={i}
                cx={p.x * size.width}
                cy={p.y * size.height}
                r={12}
                className="cursor-grab fill-white stroke-black stroke-2"
              />
            ))}
          </svg>
        </div>
        <p className="text-muted-foreground">白い枠の4つの角をドラッグして、相手のランプに合わせてください。</p>
      </div>
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <div className={cn('size-16 rounded-xl border-4 border-black', view.bit ? 'bg-white' : 'bg-black')} />
          <p className="text-lg font-medium">{view.bit ? '点灯 = 1' : '消灯 = 0'}</p>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">受信中の2進数</p>
          <div className="flex h-8 items-center gap-1">
            {view.partial.map((b, i) => (
              <Bit key={i} value={b} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">受け取った文字</p>
          <p className="min-h-10 text-3xl font-semibold break-all">{text}</p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>2進数</TableHead>
              <TableHead>文字</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((b, i) => (
              <TableRow key={i}>
                <TableCell>
                  <div className="flex gap-1">
                    {bitsOf(b.value).map((v, j) => (
                      <Bit key={j} value={v} />
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-lg">{charLabel(b.value)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
