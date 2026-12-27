import * as React from 'react'
import { AlertCircle, Check, Copy, RefreshCw, ShieldAlert, Square, Volume2 } from 'lucide-react'
import { buildReplyView, totalTokens } from '@shared/chat'
import { getModel, getThinkingOption, TOP_UP_URL, type VoiceId } from '@shared/constants'
import type {
  AssistantMessage as AssistantMessageType,
  ServerToolUseBlock,
  ThinkingBlock
} from '@shared/types'
import { Button, LogoMark, Spinner, Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui'
import { useAppStore } from '@/stores/appStore'
import { errorMessage, formatTokens } from '@/lib/utils'
import { Markdown } from './markdown'
import { ThinkingCard } from './thinking-card'
import { ToolStepCard, findToolResult } from './tool-step-card'

interface AssistantMessageProps {
  message: AssistantMessageType
  isLast: boolean
  voiceId: VoiceId
  onRegenerate: (messageId: string) => void
  onOpenSettings: () => void
  onOpenExternal: (url: string) => void
}

function WaitingDots({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2.5 py-1 text-[13px] text-muted">
      <span className="flex items-center gap-1">
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            className="size-1.5 animate-dot rounded-full bg-primary"
            style={{ animationDelay: `${dot * 160}ms` }}
          />
        ))}
      </span>
      <span className="shimmer-text font-medium">{label}</span>
    </div>
  )
}

export function AssistantMessage({
  message,
  isLast,
  voiceId,
  onRegenerate,
  onOpenSettings,
  onOpenExternal
}: AssistantMessageProps) {
  const toast = useAppStore((state) => state.toast)
  const view = React.useMemo(() => buildReplyView(message), [message])
  const isStreaming = message.status === 'streaming'
  const activeStreaming = isStreaming && isLast
  const refused = view.refusal
  const [copied, setCopied] = React.useState(false)
  const [audioState, setAudioState] = React.useState<'idle' | 'loading' | 'playing'>('idle')
  const audioRef = React.useRef<{ audio: HTMLAudioElement; url: string } | null>(null)

  const stopAudio = React.useCallback(() => {
    const current = audioRef.current
    if (current) {
      current.audio.pause()
      URL.revokeObjectURL(current.url)
      audioRef.current = null
    }
    setAudioState('idle')
  }, [])

  React.useEffect(() => stopAudio, [stopAudio])

  const copyAnswer = async () => {
    if (!view.plainText) return
    try {
      await navigator.clipboard.writeText(view.plainText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch (error) {
      toast({ tone: 'error', title: '复制失败', description: errorMessage(error) })
    }
  }

  const toggleReadAloud = async () => {
    if (audioState !== 'idle') {
      stopAudio()
      return
    }
    if (!view.plainText) return
    setAudioState('loading')
    try {
      const result = await window.deepseekDesktop.synthesizeSpeech({ text: view.plainText, voiceId })
      if (!result.ok) {
        throw result.error
      }
      const blob = new Blob([new Uint8Array(result.value.audio)], { type: result.value.mimeType })
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      audioRef.current = { audio, url }
      audio.onended = () => stopAudio()
      audio.onerror = () => {
        stopAudio()
        toast({ tone: 'error', title: '朗读失败', description: '音频播放出错，请重试。' })
      }
      await audio.play()
      setAudioState('playing')
    } catch (error) {
      stopAudio()
      toast({ tone: 'error', title: '朗读失败', description: errorMessage(error) })
    }
  }

  type ProcessGroup =
    | { type: 'thinking'; block: ThinkingBlock }
    | { type: 'tool'; block: ServerToolUseBlock }

  const groups: ProcessGroup[] = []
  for (const block of message.blocks) {
    if (block.type === 'thinking') {
      const previous = groups.at(-1)
      if (previous?.type === 'thinking') {
        previous.block = {
          ...previous.block,
          thinking: [previous.block.thinking, block.thinking].filter((part) => part.trim()).join('\n\n'),
          endedAt: block.endedAt ?? previous.block.endedAt
        }
      } else {
        groups.push({ type: 'thinking', block })
      }
    } else if (block.type === 'server_tool_use') {
      groups.push({ type: 'tool', block })
    }
  }

  const processNodes: React.ReactNode[] = groups.map((group, index) =>
    group.type === 'thinking' ? (
      <ThinkingCard
        key={`thinking-${index}`}
        block={group.block}
        streaming={activeStreaming}
        defaultOpen={activeStreaming}
        onOpenExternal={onOpenExternal}
      />
    ) : (
      <ToolStepCard
        key={`tool-${group.block.id}-${index}`}
        tool={group.block}
        result={findToolResult(message.blocks, group.block.id)}
        streaming={activeStreaming}
        onOpenExternal={onOpenExternal}
      />
    )
  )

  const waitingForFirstBlock = activeStreaming && processNodes.length === 0 && !view.hasAnswer
  const meta = [
    getModel(message.model).name,
    message.thinking === 'off' ? '不思考' : `思考 ${getThinkingOption(message.thinking).label}`,
    message.webSearch ? '联网' : null,
    totalTokens(message.usage) > 0 ? `${formatTokens(totalTokens(message.usage))} tokens` : null
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="group flex min-w-0 gap-3.5 animate-fade-up">
      <LogoMark size={28} className="mt-0.5 hidden sm:block" />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        {processNodes.length > 0 ? <div className="flex flex-col gap-2">{processNodes}</div> : null}
        {waitingForFirstBlock ? <WaitingDots label="正在连接 DeepSeek…" /> : null}

        {refused ? (
          <div className="flex items-start gap-3 rounded-2xl border border-warn/25 bg-warn-soft/70 px-4 py-3.5">
            <ShieldAlert className="mt-0.5 size-[18px] shrink-0 text-warn" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-foreground">该回答被模型内容安全策略拒绝</div>
              <div className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
                请调整提问内容，或移除可能涉及敏感信息的文件后重试。
              </div>
              {isLast ? (
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-2.5"
                  onClick={() => onRegenerate(message.id)}
                >
                  <RefreshCw className="size-3.5" />
                  重新生成
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {!refused && view.hasAnswer ? (
          <div className="min-w-0">
            <Markdown content={view.markdown} sources={view.sources} onOpenExternal={onOpenExternal} />
            {activeStreaming ? (
              <span className="ml-0.5 inline-block h-4 w-[3px] translate-y-0.5 animate-caret rounded-full bg-primary align-baseline" />
            ) : null}
          </div>
        ) : null}

        {!refused && !activeStreaming && message.stopReason === 'max_tokens' && view.hasAnswer ? (
          <div className="text-xs text-warn">回答达到长度上限，内容可能不完整，可以继续追问或重新生成。</div>
        ) : null}

        {!refused && !isStreaming && !view.hasAnswer && !message.error ? (
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
            <span>本次没有生成正文内容。</span>
            {isLast ? (
              <Button variant="secondary" size="sm" onClick={() => onRegenerate(message.id)}>
                <RefreshCw className="size-3.5" />
                重新生成
              </Button>
            ) : null}
          </div>
        ) : null}

        {!refused && message.error ? (
          <div className="flex items-start gap-3 rounded-2xl border border-danger/25 bg-danger-soft/60 px-4 py-3.5">
            <AlertCircle className="mt-0.5 size-[18px] shrink-0 text-danger" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-foreground">
                {message.error.code === 'interrupted' ? '生成中断' : '生成失败'}
              </div>
              <div className="mt-0.5 break-words text-[12.5px] leading-relaxed text-muted">
                {message.error.message}
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {message.error.code === 'invalid_key' ? (
                  <Button size="sm" variant="secondary" onClick={onOpenSettings}>
                    去设置更换密钥
                  </Button>
                ) : null}
                {message.error.code === 'insufficient_balance' ? (
                  <Button size="sm" variant="secondary" asChild>
                    <a
                      href={TOP_UP_URL}
                      onClick={(event) => {
                        event.preventDefault()
                        onOpenExternal(TOP_UP_URL)
                      }}
                    >
                      去开放平台充值
                    </a>
                  </Button>
                ) : null}
                {isLast ? (
                  <Button size="sm" variant="ghost" onClick={() => onRegenerate(message.id)}>
                    <RefreshCw className="size-3.5" />
                    重新生成
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {!isStreaming && !refused && view.hasAnswer ? (
          <div className="-mt-0.5 flex flex-wrap items-center gap-1">
            <span className="mr-auto text-[11px] font-medium tracking-wide text-muted-soft">{meta}</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="size-8 rounded-lg"
                  aria-label="复制回答"
                  onClick={copyAnswer}
                >
                  {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{copied ? '已复制' : '复制回答'}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="size-8 rounded-lg"
                  aria-label={audioState === 'playing' ? '停止朗读' : '朗读回答'}
                  onClick={() => void toggleReadAloud()}
                >
                  {audioState === 'loading' ? (
                    <Spinner className="size-4" />
                  ) : audioState === 'playing' ? (
                    <Square className="size-3.5 text-primary" />
                  ) : (
                    <Volume2 className="size-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{audioState === 'playing' ? '停止朗读' : '朗读回答'}</TooltipContent>
            </Tooltip>
            {isLast ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="size-8 rounded-lg"
                    aria-label="重新生成"
                    onClick={() => {
                      stopAudio()
                      onRegenerate(message.id)
                    }}
                  >
                    <RefreshCw className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>重新生成</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
