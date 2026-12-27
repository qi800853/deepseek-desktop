import * as React from 'react'
import { Check, Copy, FileText, PencilLine } from 'lucide-react'
import type { UserMessage as UserMessageType } from '@shared/types'
import { Button, Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui'
import { attachmentLabel } from '@/lib/attachments'
import { truncate } from '@/lib/utils'

interface UserMessageProps {
  message: UserMessageType
  disabled?: boolean
  onEdit: (messageId: string) => void
}

export function UserMessage({ message, disabled = false, onEdit }: UserMessageProps) {
  const [copied, setCopied] = React.useState(false)
  const attachments = message.attachments ?? []

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // 剪贴板不可用时忽略
    }
  }

  return (
    <div className="group flex flex-col items-end gap-2 animate-fade-up">
      {attachments.length > 0 ? (
        <div className="flex max-w-[88%] flex-wrap justify-end gap-2">
          {attachments.map((attachment) =>
            attachment.kind === 'image' && attachment.previewUrl ? (
              <div
                key={attachment.id}
                className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card"
              >
                <img
                  src={attachment.previewUrl}
                  alt={attachment.name}
                  className="h-24 w-24 object-cover"
                  loading="lazy"
                />
              </div>
            ) : (
              <div
                key={attachment.id}
                className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface/85 px-3 py-2 shadow-card"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <FileText className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="max-w-[200px] truncate text-xs font-semibold text-foreground">
                    {truncate(attachment.name, 32)}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-muted-soft">{attachmentLabel(attachment)}</div>
                </div>
              </div>
            )
          )}
        </div>
      ) : null}

      {message.content ? (
        <div className="max-w-[min(700px,90%)] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-user-bubble px-4 py-2.5 text-[15px] leading-relaxed text-user-bubble-foreground shadow-[0_14px_34px_-20px_var(--user-bubble)] select-text">
          {message.content}
        </div>
      ) : null}

      <div className="flex items-center gap-0.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-within:opacity-100">
        {message.content ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="size-7 rounded-lg"
                aria-label="复制提问"
                onClick={() => void copy()}
              >
                {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{copied ? '已复制' : '复制提问'}</TooltipContent>
          </Tooltip>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-7 rounded-lg"
              aria-label="编辑并重新发送"
              disabled={disabled}
              onClick={() => onEdit(message.id)}
            >
              <PencilLine className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>编辑并重新发送</TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}
