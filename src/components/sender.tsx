import { useEffect, useRef, useState } from 'react'
import { Bit } from '@/components/bit'
import { Lamp } from '@/components/lamp'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { bitsOf, encodable, toBytes } from '@/net/bytes'
import { Transmitter } from '@/net/phy'

const rowsOf = (text: string) => encodable(text).map((char) => ({ char, value: toBytes(char)[0] }))

export function Sender() {
  const [text, setText] = useState('')
  const [job, setJob] = useState({ text: '', id: 0 })
  const [state, setState] = useState({ lit: false, index: -1, busy: false })
  const activeRow = useRef<HTMLTableRowElement>(null)

  useEffect(() => {
    if (!job.id) return
    const tx = new Transmitter()
    tx.send(toBytes(job.text), performance.now())
    let frame = 0
    const step = () => {
      tx.tick(performance.now())
      setState({ lit: tx.lit, index: tx.index, busy: tx.busy })
      if (tx.busy) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [job])

  const send = () => {
    if (!encodable(text).length || state.busy) return
    setState({ lit: false, index: -1, busy: true })
    setJob((j) => ({ text, id: j.id + 1 }))
  }

  const rows = rowsOf(state.busy ? job.text : text)
  const byte = state.index > 0 ? Math.floor((state.index - 1) / 8) : -1
  const slot = state.index > 0 ? (state.index - 1) % 8 : -1

  useEffect(() => {
    activeRow.current?.scrollIntoView({ block: 'nearest' })
  }, [byte, state.index])

  return (
    <div className="grid min-h-0 flex-1 grid-rows-[auto_auto_minmax(0,1fr)] gap-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_28rem] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-6">
      <form
        className="flex gap-2 lg:col-start-2 lg:row-start-1"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <Input
          value={text}
          maxLength={20}
          placeholder="ひらがな・カタカナ・英数字"
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" disabled={!rows.length || state.busy}>
          {state.busy ? '送信中' : '送信'}
        </Button>
      </form>
      <div className="flex min-h-0 items-center justify-center lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <Lamp lit={state.lit} className="size-[min(36svh,80vw)] lg:size-[min(60svh,90%)]" />
      </div>
      <div className="min-h-0 overflow-y-auto lg:col-start-2 lg:row-start-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>文字</TableHead>
              <TableHead>2進数</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length > 0 && (
              <TableRow
                ref={state.index === 0 ? activeRow : undefined}
                className={cn(state.index === 0 && 'bg-muted')}
              >
                <TableCell className="text-muted-foreground">開始</TableCell>
                <TableCell>
                  <Bit value={1} muted active={state.index === 0} />
                </TableCell>
              </TableRow>
            )}
            {rows.map((row, i) => (
              <TableRow key={i} ref={i === byte ? activeRow : undefined} className={cn(i === byte && 'bg-muted')}>
                <TableCell className="text-lg">{row.char}</TableCell>
                <TableCell>
                  <div className="flex gap-0.5 sm:gap-1">
                    {bitsOf(row.value).map((b, j) => (
                      <Bit key={j} value={b} active={i === byte && slot === j} />
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
