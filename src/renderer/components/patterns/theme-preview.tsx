import type { ThemePreference } from '@shared/constants'
import { cn } from '@/lib/utils'

function MiniTheme({ mode }: { mode: 'dark' | 'light' }) {
  const dark = mode === 'dark'
  return (
    <div className={cn('flex h-full flex-1 gap-1.5 p-1.5', dark ? 'bg-preview-dark-bg' : 'bg-preview-light-bg')}>
      <div
        className={cn(
          'flex w-[32%] flex-col gap-1.5 rounded-lg border p-1.5',
          dark ? 'border-preview-dark-border bg-preview-dark-panel' : 'border-preview-light-border bg-preview-light-panel'
        )}
      >
        <span className={cn('h-1.5 w-3/4 rounded-full', dark ? 'bg-preview-dark-accent' : 'bg-preview-light-accent')} />
        <span className={cn('h-1 w-full rounded-full', dark ? 'bg-preview-dark-border' : 'bg-preview-light-border')} />
        <span className={cn('h-1 w-2/3 rounded-full', dark ? 'bg-preview-dark-border' : 'bg-preview-light-border')} />
      </div>
      <div className="flex flex-1 flex-col justify-end gap-1.5">
        <span
          className={cn('h-2 w-3/5 self-end rounded-full', dark ? 'bg-preview-dark-accent' : 'bg-preview-light-accent')}
        />
        <div
          className={cn(
            'h-4 rounded-md border',
            dark ? 'border-preview-dark-border bg-preview-dark-panel' : 'border-preview-light-border bg-preview-light-panel'
          )}
        />
      </div>
    </div>
  )
}

export function ThemePreview({ value, className }: { value: ThemePreference; className?: string }) {
  return (
    <div className={cn('flex h-[72px] w-full overflow-hidden rounded-xl border border-border', className)}>
      {value === 'system' ? (
        <>
          <MiniTheme mode="light" />
          <MiniTheme mode="dark" />
        </>
      ) : (
        <MiniTheme mode={value} />
      )}
    </div>
  )
}
