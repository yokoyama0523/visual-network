import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export function Bit({ value, active = false, muted = false }: { value: number; active?: boolean; muted?: boolean }) {
  return (
    <Badge
      variant={muted ? 'secondary' : value ? 'default' : 'outline'}
      className={cn('w-5 px-0 font-mono sm:w-6', active && 'ring-2 ring-ring ring-offset-2 ring-offset-background')}
    >
      {value}
    </Badge>
  )
}
