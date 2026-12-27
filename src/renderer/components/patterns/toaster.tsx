import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { Button } from '@/components/ui'
import { useAppStore } from '@/stores/appStore'
import { cn } from '@/lib/utils'

export function Toaster() {
  const toasts = useAppStore((state) => state.toasts)
  const dismissToast = useAppStore((state) => state.dismissToast)

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[min(380px,calc(100vw-2.5rem))] flex-col gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? AlertCircle : Info
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.97 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-border bg-surface/95 p-3.5 pr-2.5 shadow-float backdrop-blur-xl"
            >
              <span
                className={cn(
                  'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg',
                  toast.tone === 'success' && 'bg-success-soft text-success',
                  toast.tone === 'error' && 'bg-danger-soft text-danger',
                  toast.tone === 'info' && 'bg-primary-soft text-primary'
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold leading-snug text-foreground">{toast.title}</div>
                {toast.description ? (
                  <div className="mt-0.5 break-words text-xs leading-relaxed text-muted">{toast.description}</div>
                ) : null}
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                className="size-7 shrink-0"
                aria-label="关闭提示"
                onClick={() => dismissToast(toast.id)}
              >
                <X className="size-3.5" />
              </Button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
