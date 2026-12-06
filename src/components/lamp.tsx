import { Lightbulb } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Lamp({ lit, className }: { lit: boolean; className?: string }) {
  return (
    <Lightbulb
      strokeWidth={1.5}
      className={cn(
        lit
          ? 'fill-yellow-300 text-yellow-500 drop-shadow-[0_0_40px_rgba(250,204,21,0.9)]'
          : 'fill-neutral-600 text-neutral-700',
        className,
      )}
    />
  )
}
