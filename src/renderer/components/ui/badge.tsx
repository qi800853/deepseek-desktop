import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-4 whitespace-nowrap [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'border-primary/20 bg-primary-soft text-primary',
        accent: 'border-accent/25 bg-accent-soft text-accent',
        neutral: 'border-border bg-panel text-muted',
        outline: 'border-border-strong bg-transparent text-foreground-soft',
        success: 'border-success/25 bg-success-soft text-success',
        warning: 'border-warn/25 bg-warn-soft text-warn',
        danger: 'border-danger/25 bg-danger-soft text-danger'
      },
      size: {
        sm: 'px-1.5 py-0 text-[10px]',
        default: ''
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
)

export interface BadgeProps extends React.ComponentProps<'span'>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, size, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant, size }), className)} {...props} />
}

export { badgeVariants }
