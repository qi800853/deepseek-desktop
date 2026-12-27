import * as React from 'react'
import { cn } from '@/lib/utils'

interface LogoMarkProps {
  className?: string
  size?: number
  title?: string
}

/** 原创「对话气泡 + 海波」标记，配色全部走语义 token。 */
export function LogoMark({ className, size = 36, title }: LogoMarkProps) {
  const gradientId = React.useId()
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="8" y1="8" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--primary)" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="var(--panel)" stroke="var(--border-strong)" />
      <path
        d="M14 12h20a8 8 0 0 1 8 8v10a8 8 0 0 1-8 8H25.5L18 44v-6h-4a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8Z"
        fill="var(--surface)"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 22.5c3.2-3.6 6.4 3.6 9.6 0s6.4 3.6 9.6 0"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M14.5 29c3.2-3.2 6.4 3.2 9.6 0s6.4 3.2 9.6 0"
        stroke="var(--accent)"
        strokeOpacity="0.62"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="37" cy="11" r="2.3" fill="var(--accent)" />
    </svg>
  )
}
