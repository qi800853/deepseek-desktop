import * as React from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Spinner({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span role="status" aria-label="加载中" className={cn('inline-flex items-center justify-center', className)} {...props}>
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
    </span>
  )
}
