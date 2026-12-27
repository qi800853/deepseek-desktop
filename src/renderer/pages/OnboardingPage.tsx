import * as React from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Check,
  Eye,
  EyeOff,
  ExternalLink,
  Globe2,
  KeyRound,
  LockKeyhole,
  Monitor,
  Moon,
  ShieldCheck,
  Sun
} from 'lucide-react'
import {
  API_KEY_URL,
  MODELS,
  THEME_OPTIONS,
  THINKING_OPTIONS,
  getThinkingOption,
  type ChatModel,
  type ThemePreference,
  type ThinkingEffort
} from '@shared/constants'
import type { PublicSettings } from '@shared/types'
import { OnboardingFrame } from '@/components/patterns/onboarding-frame'
import { ThemePreview } from '@/components/patterns/theme-preview'
import {
  Badge,
  Button,
  Input,
  SegmentedControl,
  Switch
} from '@/components/ui'
import { useAppStore } from '@/stores/appStore'
import { cn } from '@/lib/utils'

export function OnboardingPage() {
  const settings = useAppStore((state) => state.settings)
  if (!settings) {
    return null
  }
  return <OnboardingFlow settings={settings} />
}

function OnboardingFlow({ settings }: { settings: PublicSettings }) {
  const setApiKey = useAppStore((state) => state.setApiKey)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const completeOnboarding = useAppStore((state) => state.completeOnboarding)
  const toast = useAppStore((state) => state.toast)

  const [step, setStep] = React.useState<1 | 2 | 3>(1)
  const [model, setModel] = React.useState<ChatModel>(settings.defaultModel)
  const [thinking, setThinking] = React.useState<ThinkingEffort>(settings.defaultEffort)
  const [webSearch, setWebSearch] = React.useState(settings.defaultWebSearch)
  const [theme, setTheme] = React.useState<ThemePreference>(settings.theme)
  const [finishing, setFinishing] = React.useState(false)

  const [keyInput, setKeyInput] = React.useState('')
  const [showKey, setShowKey] = React.useState(false)
  const [verifying, setVerifying] = React.useState(false)
  const [keyError, setKeyError] = React.useState<string | null>(null)

  const finish = async (skipKey = false) => {
    if (finishing) return
    if (skipKey) {
      setFinishing(true)
      const ok = await completeOnboarding({ defaultModel: model, defaultEffort: thinking, defaultWebSearch: webSearch, theme })
      if (!ok) setFinishing(false)
      return
    }
    setFinishing(true)
    const ok = await completeOnboarding({ defaultModel: model, defaultEffort: thinking, defaultWebSearch: webSearch, theme })
    if (!ok) setFinishing(false)
  }

  const verifyKey = async () => {
    const value = keyInput.trim()
    if (!value || verifying) return
    setVerifying(true)
    setKeyError(null)
    const result = await setApiKey(value)
    setVerifying(false)
    if (result.ok) {
      setKeyInput('')
      setShowKey(false)
      toast({ tone: 'success', title: 'API Key 验证通过', description: '密钥已用系统加密保存在本机。' })
      setStep(3)
    } else {
      setKeyError(result.error.message)
    }
  }

  const chooseTheme = (value: ThemePreference) => {
    setTheme(value)
    void saveSettings({ theme: value })
  }

  const thinkingInfo = getThinkingOption(thinking)

  return (
    <OnboardingFrame step={step}>
      {step === 1 ? (
        <div className="animate-fade-up">
          <Badge variant="outline" className="mb-4 border-border-strong bg-panel/50 text-[11px] font-medium text-muted">
            开始之前
          </Badge>
          <h2 className="font-display text-[26px] font-semibold leading-tight tracking-tight text-foreground">
            欢迎使用 DeepSeek Desktop
          </h2>
          <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">
            三步完成准备，大约一分钟。你只需要准备一个 DeepSeek 开放平台的 API Key。
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            {[
              { step: '01', title: '填入 API Key', text: '在 DeepSeek 开放平台申请后粘贴进来，本地校验并加密保存。' },
              { step: '02', title: '选好默认模型与思考强度', text: 'Flash 或 Pro，思考关闭 / 低 / 高 / 极深，随时可改。' },
              { step: '03', title: '开始第一次对话', text: '试试联网搜索、上传一份文档，或者让它拆解一道难题。' }
            ].map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-3 rounded-2xl border border-border/80 bg-panel/35 p-3.5"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft font-mono text-[11px] font-bold text-primary">
                  {item.step}
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-foreground">{item.title}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-muted">{item.text}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-border bg-panel/35 p-3.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="text-[11.5px] leading-relaxed text-muted">
              这是一个非官方开源客户端。API Key 只保存在本机，所有会话也仅存于你的电脑；调用 API 产生的费用由你的开放平台账户承担。
            </div>
          </div>

          <Button size="lg" className="mt-6 w-full" onClick={() => setStep(2)}>
            开始配置
            <ArrowRight className="size-4" />
          </Button>
          <div className="mt-3 text-center">
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => void finish(true)}>
              先进入界面看看，稍后再配置
            </Button>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="animate-fade-up">
          <div className="mb-5 flex size-11 items-center justify-center rounded-2xl border border-border-strong bg-primary-soft text-primary">
            <KeyRound className="size-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-[24px] font-semibold leading-tight tracking-tight text-foreground">
            连接 DeepSeek
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            粘贴你的 API Key。我们会先调用 <span className="font-mono text-[12px] text-foreground-soft">GET /models</span>{' '}
            校验（不产生费用），通过后使用系统加密保存在本机。
          </p>

          {settings.hasApiKey ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-success/25 bg-success-soft/70 px-3.5 py-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-success/15 text-success">
                <Check className="size-4" strokeWidth={2.8} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-semibold text-foreground">API Key 已连接</div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-muted">{settings.apiKeyMasked}</div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setStep(3)}>
                继续
              </Button>
            </div>
          ) : null}

          <div className="mt-5 space-y-2.5">
            <div className="relative">
              <Input
                autoFocus
                type={showKey ? 'text' : 'password'}
                value={keyInput}
                onChange={(event) => {
                  setKeyInput(event.target.value)
                  setKeyError(null)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    void verifyKey()
                  }
                }}
                placeholder="sk-..."
                aria-label="DeepSeek API Key"
                aria-invalid={Boolean(keyError)}
                autoComplete="off"
                spellCheck={false}
                className="h-12 rounded-2xl pr-12 font-mono text-[13.5px]"
              />
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute right-2 top-1/2 size-8 -translate-y-1/2 rounded-lg"
                aria-label={showKey ? '隐藏 API Key' : '显示 API Key'}
                title={showKey ? '隐藏' : '显示'}
                onClick={() => setShowKey((value) => !value)}
              >
                {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </Button>
            </div>

            {keyError ? (
              <div className="flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>{keyError}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href={API_KEY_URL}
                onClick={(event) => {
                  event.preventDefault()
                  void window.deepseekDesktop.openExternal(API_KEY_URL)
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary underline-offset-2 hover:underline"
              >
                去 DeepSeek 开放平台获取 API Key
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-soft">
                <LockKeyhole className="size-3" aria-hidden="true" />
                系统加密存储
              </span>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2">
            <Button variant="secondary" size="lg" onClick={() => setStep(1)}>
              <ArrowLeft className="size-4" />
              上一步
            </Button>
            <Button
              size="lg"
              className="flex-1"
              loading={verifying}
              disabled={!keyInput.trim() && !settings.hasApiKey}
              onClick={() => {
                if (keyInput.trim()) {
                  void verifyKey()
                } else {
                  setStep(3)
                }
              }}
            >
              {keyInput.trim() ? '验证并继续' : '继续'}
              <ArrowRight className="size-4" />
            </Button>
          </div>
          <div className="mt-3 text-center">
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => void finish(true)}>
              暂不配置，先进入应用
            </Button>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="animate-fade-up">
          <h2 className="font-display text-[24px] font-semibold leading-tight tracking-tight text-foreground">
            按你的习惯开始
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            这些只是默认值，进入应用后随时可以在输入框和设置里修改。
          </p>

          <div className="mt-5 space-y-5">
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-foreground">
                <span className="flex size-5 items-center justify-center rounded-md bg-primary-soft text-primary">
                  <BrainCircuit className="size-3" aria-hidden="true" />
                </span>
                默认模型
              </div>
              <div className="grid grid-cols-2 gap-2">
                {MODELS.map((item) => {
                  const active = model === item.id
                  return (
                    <Button
                      key={item.id}
                      variant="outline"
                      className={cn(
                        'relative h-auto w-full flex-col items-stretch gap-1 whitespace-normal rounded-2xl border p-3 text-left hover:bg-panel/50',
                        active && 'border-primary bg-primary-soft/50 ring-2 ring-primary/15 hover:bg-primary-soft/50'
                      )}
                      aria-pressed={active}
                      onClick={() => setModel(item.id)}
                    >
                      <span className="flex items-center gap-1.5 pr-6 text-[12.5px] font-semibold text-foreground">
                        {item.name}
                        <Badge variant={active ? 'default' : 'neutral'} size="sm">
                          {item.badge}
                        </Badge>
                      </span>
                      <span className="text-[11px] font-normal leading-relaxed text-muted">{item.description}</span>
                      {active ? (
                        <span className="absolute right-2.5 top-2.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-2.5" strokeWidth={3.2} aria-hidden="true" />
                        </span>
                      ) : null}
                    </Button>
                  )
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[12.5px] font-semibold text-foreground">思考强度</div>
              <SegmentedControl
                ariaLabel="默认思考强度"
                value={thinking}
                options={THINKING_OPTIONS.map((option) => ({
                  value: option.value,
                  label: option.value === 'off' ? '关闭' : option.label
                }))}
                onValueChange={setThinking}
                fullWidth
                className="rounded-2xl bg-panel/50 p-1.5"
                itemClassName="h-9 rounded-xl text-[13px]"
              />
              <div className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                {thinkingInfo.description}。思考强度越高，复杂问题越稳，但等待更久。
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-border bg-panel/35 px-3.5 py-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Globe2 className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-semibold text-foreground">默认开启联网搜索</div>
                <div className="mt-0.5 text-[11px] text-muted">让模型按需检索最新资料并附上来源</div>
              </div>
              <Switch checked={webSearch} onCheckedChange={setWebSearch} aria-label="默认开启联网搜索" />
            </div>

            <div>
              <div className="mb-2 text-[12.5px] font-semibold text-foreground">外观主题</div>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((option) => {
                  const active = theme === option.value
                  return (
                    <Button
                      key={option.value}
                      variant="outline"
                      className={cn(
                        'relative h-auto w-full flex-col items-stretch gap-2 whitespace-normal rounded-2xl border p-2 text-left hover:bg-panel/50',
                        active && 'border-primary bg-primary-soft/50 ring-2 ring-primary/15 hover:bg-primary-soft/50'
                      )}
                      aria-pressed={active}
                      onClick={() => chooseTheme(option.value)}
                    >
                      <ThemePreview value={option.value} className="h-[58px]" />
                      <span className="flex items-center gap-1 px-0.5 text-[11.5px] font-semibold text-foreground">
                        {option.value === 'system' ? (
                          <Monitor className="size-3 text-muted" aria-hidden="true" />
                        ) : option.value === 'dark' ? (
                          <Moon className="size-3 text-muted" aria-hidden="true" />
                        ) : (
                          <Sun className="size-3 text-muted" aria-hidden="true" />
                        )}
                        {option.label}
                      </span>
                      {active ? (
                        <span className="absolute right-2 top-2 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-2.5" strokeWidth={3.2} aria-hidden="true" />
                        </span>
                      ) : null}
                    </Button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2">
            <Button variant="secondary" size="lg" onClick={() => setStep(2)}>
              <ArrowLeft className="size-4" />
              上一步
            </Button>
            <Button size="lg" className="flex-1" loading={finishing} onClick={() => void finish()}>
              进入 DeepSeek Desktop
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}
    </OnboardingFrame>
  )
}
