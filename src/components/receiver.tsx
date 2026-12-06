import { useEffect, useRef, useState } from 'react'
import { Bit } from '@/components/bit'
import { Lamp } from '@/components/lamp'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { type Facing, useCamera } from '@/hooks/use-camera'
import { bitsOf, charLabel, toText } from '@/net/bytes'
import { type Box, LampFinder } from '@/net/camera'
import { Receiver as Rx, type RxByte } from '@/net/phy'

type View = {
  bit: number
  partial: number[]
  bytes: RxByte[]
  messages: RxByte[][]
  box: Box | null
  found: boolean
  width: number
  height: number
}

const empty: View = { bit: 0, partial: [], bytes: [], messages: [], box: null, found: false, width: 0, height: 0 }

export function Receiver() {
  const [facing, setFacing] = useState<Facing>('user')
  const { stream, error } = useCamera(facing)
  const video = useRef<HTMLVideoElement>(null)
  const [rx] = useState(() => new Rx())
  const [view, setView] = useState<View>(empty)

  useEffect(() => {
    const el = video.current
    if (!el || !stream) return
    el.srcObject = stream
    rx.reset()
    const finder = new LampFinder()
    let handle = 0
    let stopped = false
    let last: Box | null = null
    const step = () => {
      if (stopped) return
      const sight = finder.see(el)
      if (sight) {
        rx.push(performance.now(), sight.level)
        if (sight.box) last = sight.box
        setView({
          bit: rx.bit,
          partial: rx.partial,
          bytes: rx.bytes,
          messages: rx.messages,
          box: last,
          found: sight.box !== null,
          width: sight.width,
          height: sight.height,
        })
      }
      handle = el.requestVideoFrameCallback(step)
    }
    handle = el.requestVideoFrameCallback(step)
    return () => {
      stopped = true
      el.cancelVideoFrameCallback(handle)
    }
  }, [stream, rx])

  const shown = view.bytes.length ? view.bytes : (view.messages[0] ?? [])
  const text = toText(shown.map((b) => b.value))

  return (
    <div className="grid flex-1 content-start gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_28rem]">
      <div className="flex flex-col gap-3">
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={0}
          value={facing}
          onValueChange={(v) => v && setFacing(v as Facing)}
        >
          <ToggleGroupItem value="user" className="px-4">
            インカメ
          </ToggleGroupItem>
          <ToggleGroupItem value="environment" className="px-4">
            アウトカメ
          </ToggleGroupItem>
        </ToggleGroup>
        {error && (
          <Alert variant="destructive">
            <AlertTitle>カメラ</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="relative">
          <video
            ref={video}
            autoPlay
            playsInline
            muted
            className="block max-h-[50svh] w-full rounded-2xl bg-black object-contain lg:max-h-[70svh]"
          />
          {view.width > 0 && view.box && (
            <svg
              viewBox={`0 0 ${view.width} ${view.height}`}
              preserveAspectRatio="xMidYMid meet"
              className="pointer-events-none absolute inset-0 size-full"
            >
              <rect
                x={view.box.x - 1}
                y={view.box.y - 1}
                width={view.box.w + 2}
                height={view.box.h + 2}
                rx={2}
                vectorEffect="non-scaling-stroke"
                strokeWidth={3}
                strokeDasharray={view.found ? undefined : '6 4'}
                className={view.found ? 'fill-none stroke-yellow-400' : 'fill-none stroke-white'}
              />
            </svg>
          )}
        </div>
        <p className="text-muted-foreground">相手の電球をカメラに映してください。</p>
      </div>
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Lamp lit={view.bit === 1} className="size-16" />
          <p className="text-lg font-medium">{view.bit ? '点灯 = 1' : '消灯 = 0'}</p>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">受信中の2進数</p>
          <div className="flex h-8 items-center gap-0.5 sm:gap-1">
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
                  <div className="flex gap-0.5 sm:gap-1">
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
