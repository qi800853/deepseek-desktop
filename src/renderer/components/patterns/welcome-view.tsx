import { ArrowUpRight, BrainCircuit, Code2, Globe2, KeyRound, Mic, Paperclip, Sparkles, Volume2 } from 'lucide-react'
import { getModel, getThinkingOption, SUGGESTIONS, type ChatModel, type ThinkingEffort } from '@shared/constants'
import { Badge, Button, LogoMark } from '@/components/ui'

interface WelcomeViewProps {
  hasApiKey: boolean
  model: ChatModel
  thinking: ThinkingEffort
  webSearch: boolean
  onSuggestion: (prompt: string) => void
  onOpenSettings: () => void
}

const SUGGESTION_ICONS = {
  sparkles: Sparkles,
  globe: Globe2,
  brain: BrainCircuit,
  code: Code2
} as const

export function WelcomeView({ hasApiKey, model, thinking, webSearch, onSuggestion, onOpenSettings }: WelcomeViewProps) {
  const thinkingLabel = thinking === 'off' ? '不思考' : `思考 ${getThinkingOption(thinking).label}`

  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-[8%] size-[520px] -translate-x-1/2 rounded-full bg-glow-1 blur-[110px] animate-aurora" />
        <div className="absolute left-[58%] top-[26%] size-[320px] rounded-full bg-glow-2 blur-[100px] animate-aurora [animation-delay:-6s]" />
      </div>

      <div className="relative mx-auto flex min-h-full w-full max-w-[880px] flex-col items-center justify-center px-6 py-10 text-center">
        <div className="relative mb-6 animate-fade-up">
          <div className="absolute inset-0 -z-10 rounded-[26px] bg-primary/30 blur-2xl animate-glow-pulse" />
          <div className="flex size-[68px] items-center justify-center rounded-[24px] border border-border-strong bg-surface/80 shadow-glow backdrop-blur-xl">
            <LogoMark size={42} />
          </div>
        </div>

        <div className="animate-fade-up [animation-delay:60ms]">
          <Badge variant="outline" className="mb-4 gap-1.5 border-border-strong bg-surface/60 px-2.5 py-1 text-[11px] font-medium text-muted backdrop-blur">
            <span className="size-1.5 rounded-full bg-success" />
            {getModel(model).name} · {thinkingLabel} · {webSearch ? '联网搜索已开启' : '联网搜索已关闭'}
          </Badge>
          <h1 className="bg-gradient-to-r from-foreground via-foreground to-primary bg-clip-text font-display text-[30px] font-semibold leading-tight tracking-tight text-transparent sm:text-[34px]">
            今天有什么可以帮到你？
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted">
            深度思考、联网搜索、文件问答与语音，都收进一个安静的桌面客户端。
          </p>
        </div>

        {!hasApiKey ? (
          <div className="mt-6 flex w-full max-w-xl items-center gap-3 rounded-2xl border border-warn/25 bg-warn-soft/70 px-4 py-3 text-left animate-fade-up [animation-delay:100ms]">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-warn/15 text-warn">
              <KeyRound className="size-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-foreground">还没有配置 API Key</div>
              <div className="mt-0.5 text-xs leading-relaxed text-muted">
                填入 DeepSeek 开放平台的 API Key 后即可开始对话，密钥只保存在本机。
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={onOpenSettings}>
              去配置
            </Button>
          </div>
        ) : null}

        <div className="mt-8 grid w-full max-w-[740px] grid-cols-1 gap-3 sm:grid-cols-2">
          {SUGGESTIONS.map((suggestion, index) => {
            const Icon = SUGGESTION_ICONS[suggestion.icon]
            return (
              <Button
                key={suggestion.title}
                variant="glass"
                className="group relative h-auto min-h-[100px] w-full flex-col items-start justify-start gap-2 overflow-hidden rounded-2xl p-4 text-left whitespace-normal animate-fade-up"
                style={{ animationDelay: `${120 + index * 50}ms` }}
                onClick={() => onSuggestion(suggestion.prompt)}
              >
                <span className="flex w-full items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-xl border border-border bg-surface/80 text-primary shadow-sm transition-colors group-hover:border-primary/40 group-hover:bg-primary-soft">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="font-display text-[13.5px] font-semibold text-foreground">{suggestion.title}</span>
                  <ArrowUpRight
                    className="ml-auto size-4 text-muted-soft opacity-0 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </span>
                <span className="line-clamp-2 text-xs font-normal leading-relaxed text-muted">
                  {suggestion.prompt}
                </span>
              </Button>
            )
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11.5px] font-medium text-muted-soft">
          <span className="inline-flex items-center gap-1.5">
            <BrainCircuit className="size-3.5" aria-hidden="true" />
            三档思考强度
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Globe2 className="size-3.5" aria-hidden="true" />
            联网搜索与引用
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Paperclip className="size-3.5" aria-hidden="true" />
            PDF / 图片问答
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Mic className="size-3.5" aria-hidden="true" />
            语音输入
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Volume2 className="size-3.5" aria-hidden="true" />
            朗读回答
          </span>
        </div>
      </div>
    </div>
  )
}
