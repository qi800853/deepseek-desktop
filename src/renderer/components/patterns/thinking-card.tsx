import * as React from 'react'
import { BrainCircuit, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui'
import type { ThinkingBlock } from '@shared/types'
import { cn, formatThinkingDuration } from '@/lib/utils'
import { Markdown } from './markdown'

interface ThinkingCardProps {
  block: ThinkingBlock
  streaming: boolean
  defaultOpen: boolean
  onOpenExternal?: (url: string) => void
}

export function ThinkingCard({ block, streaming, defaultOpen, onOpenExternal }: ThinkingCardProps) {
  const [open, setOpen] = React.useState(defaultOpen)
  const touched = React.useRef(false)

  React.useEffect(() => {
    if (!touched.current) {
      setOpen(defaultOpen)
    }
  }, [defaultOpen])

  const hasContent = block.thinking.trim().length > 0
  const active = streaming && block.endedAt === undefined
  const duration = block.endedAt !== undefined ? Math.max(0, block.endedAt - block.startedAt) : 0

  if (!hasContent && !active) {
    return null
  }

  return (
    <div className="rounded-2xl border border-border/80 bg-panel/35">
      <Button
        variant="ghost"
        className="h-auto w-full justify-start gap-2 rounded-2xl px-3 py-2.5 text-left text-[13px] font-medium text-muted hover:bg-panel/70 hover:text-foreground-soft"
        onClick={() => {
          touched.current = true
          setOpen((value) => !value)
        }}
        aria-expanded={open}
      >
        <span
          className={cn(
            'flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary',
            active && 'animate-glow-pulse'
          )}
        >
          <BrainCircuit className="size-3.5" aria-hidden="true" />
        </span>
        <span className="flex-1 truncate">
          {active ? (
            <span className="shimmer-text">正在深度思考…</span>
          ) : (
            <>已深度思考{block.endedAt !== undefined ? ` · 用时 ${formatThinkingDuration(duration)}` : ''}</>
          )}
        </span>
        <ChevronDown
          className={cn('size-4 shrink-0 text-muted-soft transition-transform duration-200', open && 'rotate-180')}
          aria-hidden="true"
        />
      </Button>
      {open ? (
        <div className="animate-fade-in px-4 pb-3.5 pt-0.5">
          {hasContent ? (
            <div className="border-l-2 border-border-strong/70 pl-3.5">
              <Markdown content={block.thinking} variant="thinking" onOpenExternal={onOpenExternal} />
              {active ? (
                <span className="ml-0.5 inline-block h-3.5 w-[3px] translate-y-0.5 animate-caret rounded-full bg-primary align-baseline" />
              ) : null}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 py-1">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="size-1.5 animate-dot rounded-full bg-primary"
                  style={{ animationDelay: `${dot * 160}ms` }}
                />
              ))}
              <span className="ml-1 text-xs text-muted-soft">正在整理思路</span>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
