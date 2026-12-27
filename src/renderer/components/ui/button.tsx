import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 ease-out select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-[0_12px_30px_-16px_var(--primary)] hover:bg-primary-strong',
        secondary:
          'border border-border bg-panel/70 text-foreground hover:border-border-strong hover:bg-panel-strong',
        outline:
          'border border-border bg-transparent text-foreground hover:border-border-strong hover:bg-panel',
        ghost: 'text-muted hover:bg-panel hover:text-foreground',
        subtle: 'bg-primary-soft text-primary hover:bg-primary/20',
        glass:
          'border border-border bg-surface-glass text-foreground backdrop-blur-xl hover:border-border-strong hover:bg-surface',
        danger: 'bg-danger text-primary-foreground hover:bg-danger/90',
        'ghost-danger': 'text-danger hover:bg-danger-soft'
      },
      size: {
        sm: 'h-8 rounded-lg px-3 text-xs',
        default: 'h-10 px-4',
        lg: 'h-11 rounded-2xl px-5',
        icon: 'size-9 rounded-xl p-0',
        'icon-sm': 'size-8 rounded-lg p-0',
        pill: 'h-9 rounded-full px-3.5 text-[13px]'
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
)

export interface ButtonProps extends React.ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          {children}
        </>
      )}
    </Comp>
  )
}
