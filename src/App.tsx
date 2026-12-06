import { useState } from 'react'
import { Receiver } from '@/components/receiver'
import { Sender } from '@/components/sender'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export default function App() {
  const [role, setRole] = useState('send')
  return (
    <div className="flex h-svh flex-col overflow-hidden">
      <header className="flex items-center justify-between border-b px-4 py-3 sm:px-6">
        <h1 className="text-lg font-semibold">Visual Network</h1>
        <ToggleGroup type="single" variant="outline" spacing={0} value={role} onValueChange={(v) => v && setRole(v)}>
          <ToggleGroupItem value="send" className="px-4">
            送信
          </ToggleGroupItem>
          <ToggleGroupItem value="recv" className="px-4">
            受信
          </ToggleGroupItem>
        </ToggleGroup>
      </header>
      {role === 'send' ? <Sender /> : <Receiver />}
    </div>
  )
}
