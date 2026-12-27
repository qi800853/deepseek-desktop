import { LogoMark } from '@/components/ui'
import { cn } from '@/lib/utils'

interface BrandProps {
  compact?: boolean
  showSubtitle?: boolean
  className?: string
}

export function Brand({ compact = false, showSubtitle = true, className }: BrandProps) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark size={compact ? 32 : 36} />
      {compact ? null : (
        <div className="min-w-0 leading-tight">
          <div className="truncate font-display text-[15px] font-semibold tracking-tight text-foreground">
            DeepSeek Desktop
          </div>
          {showSubtitle ? (
            <div className="mt-0.5 truncate text-[10.5px] font-medium tracking-[0.08em] text-muted-soft">
              清欢 · 非官方开源客户端
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
