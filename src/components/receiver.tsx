import { useEffect, useRef, useState } from 'react'
import { Bit } from '@/components/bit'
import { type Done, DoneDialog } from '@/components/done-dialog'
import { Lamp } from '@/components/lamp'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { type Facing, useCamera } from '@/hooks/use-camera'
import { bitsOf, charOf, toText } from '@/net/bytes'
import { type Box, LampFinder } from '@/net/camera'
import { Receiver as Rx, STOP } from '@/net/phy'

type View = {
  bit: number
  partial: number[]
  bytes: number[]
  messages: number[][]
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
  const [done, setDone] = useState<Done>({ open: false, text: '' })
  const lastRow = useRef<HTMLTableRowElement>(null)

  useEffect(() => {
    const el = video.current
    if (!el || !stream) return
    el.srcObject = stream
    rx.reset()
    const finder = new LampFinder()
    let handle = 0
    let stopped = false
    let last: Box | null = null
    let seen = rx.messages[0]
    const step = () => {
      if (stopped) return
      const sight = finder.see(el)
      if (sight) {
        rx.push(performance.now(), sight.level)
        if (sight.box) last = sight.box
        if (rx.messages[0] !== seen) {
          seen = rx.messages[0]
          setDone({ open: true, text: toText(seen) })
        }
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

  const ended = !view.bytes.length && view.messages.length > 0
  const shown = ended ? view.messages[0] : view.bytes
  const text = toText(shown)

  useEffect(() => {
    lastRow.current?.scrollIntoView({ block: 'nearest' })
  }, [shown.length, ended])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-6 lg:flex-row lg:gap-6">
      <div className="flex flex-col gap-3 lg:min-w-0 lg:flex-1">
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
            className="block max-h-[35svh] w-full rounded-2xl bg-black object-cover lg:max-h-[65svh]"
          />
          {view.width > 0 && view.box && (
            <svg
              viewBox={`0 0 ${view.width} ${view.height}`}
              preserveAspectRatio="xMidYMid slice"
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
        <p className="text-sm text-muted-foreground">相手の電球をカメラに映してください。</p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:w-[28rem] lg:flex-none">
        <div className="flex items-center gap-3">
          <Lamp lit={view.bit === 1} className="size-12 shrink-0" />
          <div className="flex flex-col gap-1">
            <p className="text-sm text-muted-foreground">受信中の2進数</p>
            <div className="flex h-6 items-center gap-0.5 sm:gap-1">
              {view.partial.map((b, i) => (
                <Bit key={i} value={b} />
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">受け取った文字</p>
          <p className="min-h-8 text-2xl font-semibold break-all">{text}</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>2進数</TableHead>
                <TableHead>文字</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((b, i) => (
                <TableRow key={i} ref={i === shown.length - 1 && !ended ? lastRow : undefined}>
                  <TableCell>
                    <div className="flex gap-0.5 sm:gap-1">
                      {bitsOf(b).map((v, j) => (
                        <Bit key={j} value={v} />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-lg">{charOf(b)}</TableCell>
                </TableRow>
              ))}
              {ended && (
                <TableRow ref={lastRow}>
                  <TableCell>
                    <div className="flex gap-0.5 sm:gap-1">
                      {STOP.map((v, j) => (
                        <Bit key={j} value={v} muted />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">終了</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      <DoneDialog
        done={done}
        title="受信しました"
        label="受け取った文字"
        onClose={() => setDone((d) => ({ ...d, open: false }))}
      />
    </div>
  )
}
