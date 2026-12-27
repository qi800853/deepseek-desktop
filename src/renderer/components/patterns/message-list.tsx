import * as React from 'react'
import { ArrowDown } from 'lucide-react'
import type { VoiceId } from '@shared/constants'
import type { Conversation } from '@shared/types'
import { Button } from '@/components/ui'
import { AssistantMessage } from './assistant-message'
import { UserMessage } from './user-message'

interface MessageListProps {
  conversation: Conversation
  busy: boolean
  voiceId: VoiceId
  onRegenerate: (assistantId: string) => void
  onEdit: (messageId: string) => void
  onOpenSettings: () => void
  onOpenExternal: (url: string) => void
}

export function MessageList({
  conversation,
  busy,
  voiceId,
  onRegenerate,
  onEdit,
  onOpenSettings,
  onOpenExternal
}: MessageListProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const nearBottomRef = React.useRef(true)
  const [showJump, setShowJump] = React.useState(false)
  const messages = conversation.messages
  const last = messages[messages.length - 1]
  const lastSignature = last
    ? `${last.id}:${last.role === 'assistant' ? `${last.status}:${last.blocks.length}:${last.blocks.reduce((sum, block) => sum + (block.type === 'text' ? block.text.length : block.type === 'thinking' ? block.thinking.length : 0), 0)}` : last.content.length}`
    : ''

  React.useEffect(() => {
    nearBottomRef.current = true
    setShowJump(false)
    const element = scrollRef.current
    if (element) {
      element.scrollTop = element.scrollHeight
    }
  }, [conversation.id])

  React.useEffect(() => {
    if (!nearBottomRef.current) return
    const frame = window.requestAnimationFrame(() => {
      const element = scrollRef.current
      if (element) {
        element.scrollTop = element.scrollHeight
      }
    })
    return () => window.cancelAnimationFrame(frame)
  }, [lastSignature])

  const handleScroll = () => {
    const element = scrollRef.current
    if (!element) return
    const near = element.scrollHeight - element.scrollTop - element.clientHeight < 140
    nearBottomRef.current = near
    setShowJump(!near)
  }

  const jumpToBottom = () => {
    const element = scrollRef.current
    if (!element) return
    nearBottomRef.current = true
    setShowJump(false)
    element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' })
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto overscroll-contain"
        role="log"
        aria-label="对话消息"
        aria-live="polite"
      >
        <div className="mx-auto flex w-full max-w-[860px] flex-col gap-5 px-5 pb-5 pt-5 md:px-8">
          {messages.map((message, index) =>
            message.role === 'user' ? (
              <UserMessage
                key={message.id}
                message={message}
                disabled={busy}
                onEdit={onEdit}
              />
            ) : (
              <AssistantMessage
                key={message.id}
                message={message}
                isLast={index === messages.length - 1}
                voiceId={voiceId}
                onRegenerate={onRegenerate}
                onOpenSettings={onOpenSettings}
                onOpenExternal={onOpenExternal}
              />
            )
          )}
          <div className="pt-1 text-center text-[11px] leading-relaxed text-muted-soft">
            内容由 AI 生成，请仔细甄别 · DeepSeek Desktop 是非官方开源客户端
          </div>
        </div>
      </div>
      {showJump ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-end pr-5">
          <Button
            variant="glass"
            size="pill"
            className="pointer-events-auto h-8 gap-1.5 border-border-strong bg-surface/90 px-3 text-xs shadow-float"
            onClick={jumpToBottom}
          >
            <ArrowDown className="size-3.5" />
            回到底部
          </Button>
        </div>
      ) : null}
    </div>
  )
}
