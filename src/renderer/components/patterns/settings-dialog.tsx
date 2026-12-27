import * as React from 'react'
import {
  AlertCircle,
  BookOpen,
  BrainCircuit,
  Check,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileJson,
  Globe2,
  Info,
  KeyRound,
  MessageCircle,
  Monitor,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Sun,
  Trash2,
  TriangleAlert,
  Upload,
  Volume2
} from 'lucide-react'
import {
  API_KEY_URL,
  getThinkingOption,
  ISSUES_URL,
  MODELS,
  RELEASES_URL,
  REPO_URL,
  THEME_OPTIONS,
  THINKING_OPTIONS,
  VOICES
} from '@shared/constants'
import type { AppInfo, IpcResult, PublicSettings, SettingsPatch } from '@shared/types'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FileInput,
  Input,
  LogoMark,
  SegmentedControl,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from '@/components/ui'
import { parseBackup } from '@/lib/storage'
import { cn, errorMessage } from '@/lib/utils'
import type { ToastTone } from '@/stores/appStore'
import { ThemePreview } from './theme-preview'

export type SettingsTab = 'general' | 'key' | 'data' | 'about'

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: SettingsTab
  settings: PublicSettings
  info: AppInfo
  onSave: (patch: SettingsPatch) => Promise<PublicSettings | null>
  onSetApiKey: (key: string) => Promise<IpcResult<PublicSettings>>
  onClearApiKey: () => Promise<void>
  onExport: () => void
  onImport: (text: string) => Promise<void>
  onClearChats: () => Promise<void>
  onOpenExternal: (url: string) => void
  onToast: (input: { tone?: ToastTone; title: string; description?: string }) => void
}

function Section({
  title,
  description,
  children
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="font-display text-[13px] font-semibold text-foreground">{title}</h3>
        {description ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p> : null}
      </div>
      {children}
    </section>
  )
}

function GeneralPanel({
  settings,
  onSave
}: {
  settings: PublicSettings
  onSave: (patch: SettingsPatch) => Promise<PublicSettings | null>
}) {
  const thinking = getThinkingOption(settings.defaultEffort)
  return (
    <>
      <Section title="外观主题" description="默认跟随系统深浅色，也可以固定为深海暗色或浅色。">
        <div className="grid grid-cols-3 gap-2.5">
          {THEME_OPTIONS.map((option) => {
            const active = settings.theme === option.value
            return (
              <Button
                key={option.value}
                variant="outline"
                className={cn(
                  'relative h-auto w-full flex-col items-stretch gap-2.5 whitespace-normal rounded-2xl border p-2.5 text-left hover:bg-panel/50',
                  active && 'border-primary bg-primary-soft/50 ring-2 ring-primary/15 hover:bg-primary-soft/50'
                )}
                aria-pressed={active}
                onClick={() => void onSave({ theme: option.value })}
              >
                <ThemePreview value={option.value} />
                <span className="flex items-center gap-1.5 px-1 pb-0.5">
                  {option.value === 'system' ? (
                    <Monitor className="size-3.5 text-muted" aria-hidden="true" />
                  ) : option.value === 'dark' ? (
                    <Moon className="size-3.5 text-muted" aria-hidden="true" />
                  ) : (
                    <Sun className="size-3.5 text-muted" aria-hidden="true" />
                  )}
                  <span className="text-[12.5px] font-semibold text-foreground">{option.label}</span>
                </span>
                {active ? (
                  <span className="absolute right-3 top-3 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                    <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                ) : null}
              </Button>
            )
          })}
        </div>
      </Section>

      <Section title="默认模型" description="新对话默认使用的模型，对话过程中随时可以在输入框左下角切换。">
        <div className="grid grid-cols-2 gap-2.5">
          {MODELS.map((model) => {
            const active = settings.defaultModel === model.id
            return (
              <Button
                key={model.id}
                variant="outline"
                className={cn(
                  'relative h-auto w-full flex-col items-stretch gap-1.5 whitespace-normal rounded-2xl border p-3.5 text-left hover:bg-panel/50',
                  active && 'border-primary bg-primary-soft/50 ring-2 ring-primary/15 hover:bg-primary-soft/50'
                )}
                aria-pressed={active}
                onClick={() => void onSave({ defaultModel: model.id })}
              >
                <span className="flex items-center gap-2 pr-6">
                  <Cpu className="size-4 text-primary" aria-hidden="true" />
                  <span className="font-display text-[13px] font-semibold text-foreground">{model.name}</span>
                  <Badge variant={active ? 'default' : 'neutral'} size="sm">
                    {model.badge}
                  </Badge>
                </span>
                <span className="text-xs font-normal leading-relaxed text-muted">{model.description}</span>
                {active ? (
                  <span className="absolute right-3 top-3 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                ) : null}
              </Button>
            )
          })}
        </div>
      </Section>

      <Section title="默认思考强度" description="仅影响新对话；当前对话的强度在输入框左下角单独设置。">
        <SegmentedControl
          ariaLabel="默认思考强度"
          value={settings.defaultEffort}
          options={THINKING_OPTIONS.map((option) => ({ value: option.value, label: option.value === 'off' ? '关闭' : option.label }))}
          onValueChange={(value) => void onSave({ defaultEffort: value })}
          fullWidth
          className="rounded-2xl bg-panel/50 p-1.5"
          itemClassName="h-9 rounded-xl text-[13px]"
        />
        <div className="flex items-start gap-2 rounded-xl bg-panel/45 px-3 py-2 text-xs leading-relaxed text-muted">
          <BrainCircuit className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <span className="font-semibold text-foreground-soft">{thinking.label}</span>：{thinking.description}
          </span>
        </div>
      </Section>

      <Section title="联网搜索" description="开启后模型可按需发起联网搜索并附上来源；需要读取链接时也可自动打开网页。">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-panel/35 px-4 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Globe2 className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-foreground">新对话默认开启联网搜索</div>
            <div className="mt-0.5 text-xs text-muted">关闭后仍可在输入框左下角随时打开</div>
          </div>
          <Switch
            checked={settings.defaultWebSearch}
            onCheckedChange={(checked) => void onSave({ defaultWebSearch: checked })}
            aria-label="新对话默认开启联网搜索"
          />
        </div>
      </Section>

      <Section title="朗读音色" description="点击回答下方的朗读按钮时使用的音色。">
        <div className="grid grid-cols-2 gap-2.5">
          {VOICES.map((voice) => {
            const active = settings.voiceId === voice.id
            return (
              <Button
                key={voice.id}
                variant="outline"
                className={cn(
                  'relative h-auto w-full items-center justify-start gap-2.5 whitespace-normal rounded-2xl border p-3 text-left hover:bg-panel/50',
                  active && 'border-primary bg-primary-soft/50 ring-2 ring-primary/15 hover:bg-primary-soft/50'
                )}
                aria-pressed={active}
                onClick={() => void onSave({ voiceId: voice.id })}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Volume2 className="size-4" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="text-[13px] font-semibold text-foreground">{voice.label}</span>
                  <span className="mt-0.5 text-[11px] font-normal text-muted">{voice.description}</span>
                </span>
                {active ? <Check className="size-4 shrink-0 text-primary" aria-hidden="true" /> : null}
              </Button>
            )
          })}
        </div>
      </Section>
    </>
  )
}

function KeyPanel({
  settings,
  onSetApiKey,
  onClearApiKey,
  onOpenExternal,
  onToast
}: {
  settings: PublicSettings
  onSetApiKey: SettingsDialogProps['onSetApiKey']
  onClearApiKey: () => Promise<void>
  onOpenExternal: (url: string) => void
  onToast: SettingsDialogProps['onToast']
}) {
  const [keyInput, setKeyInput] = React.useState('')
  const [showKey, setShowKey] = React.useState(false)
  const [verifying, setVerifying] = React.useState(false)
  const [keyError, setKeyError] = React.useState<string | null>(null)
  const [keyOk, setKeyOk] = React.useState(false)
  const [removeOpen, setRemoveOpen] = React.useState(false)

  const submitKey = async () => {
    const value = keyInput.trim()
    if (!value || verifying) return
    setVerifying(true)
    setKeyError(null)
    setKeyOk(false)
    const result = await onSetApiKey(value)
    setVerifying(false)
    if (result.ok) {
      setKeyInput('')
      setShowKey(false)
      setKeyOk(true)
      onToast({ tone: 'success', title: 'API Key 已验证并保存', description: '密钥已用系统加密保存在本机。' })
    } else {
      setKeyError(result.error.message)
    }
  }

  return (
    <>
      <Section title="当前状态" description="DeepSeek Desktop 只使用你自己的 DeepSeek 开放平台 API Key。">
        {settings.hasApiKey ? (
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-panel/35 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-success-soft text-success">
              <ShieldCheck className="size-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-foreground">API Key 已配置</span>
                <Badge variant="success">可用</Badge>
                {settings.apiKeySource === 'env' ? <Badge variant="accent">环境变量</Badge> : null}
              </div>
              <div className="mt-1 font-mono text-xs text-muted">{settings.apiKeyMasked}</div>
              <div className="mt-1.5 text-[11.5px] leading-relaxed text-muted-soft">
                {settings.apiKeySource === 'env'
                  ? '当前使用环境变量 DEEPSEEK_API_KEY；它不会写入本地设置文件。'
                  : '已使用系统加密保存在本机，只有主进程在网络请求时解密使用。'}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-2xl border border-warn/25 bg-warn-soft/70 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-warn/15 text-warn">
              <TriangleAlert className="size-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-foreground">尚未配置 API Key</div>
              <div className="mt-1 text-xs leading-relaxed text-muted">
                在下方填入 API Key，验证通过后即可开始对话。获取地址：
                <a
                  href={API_KEY_URL}
                  onClick={(event) => {
                    event.preventDefault()
                    onOpenExternal(API_KEY_URL)
                  }}
                  className="ml-1 font-medium text-primary underline underline-offset-2"
                >
                  platform.deepseek.com/api_keys
                </a>
              </div>
            </div>
          </div>
        )}
      </Section>

      <Section
        title={settings.hasApiKey ? '更换 API Key' : '填入 API Key'}
        description="保存前会调用 GET /models 校验密钥有效性，校验不会产生费用。"
      >
        <div className="space-y-2.5">
          <div className="relative">
            <Input
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={(event) => {
                setKeyInput(event.target.value)
                setKeyError(null)
                setKeyOk(false)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void submitKey()
                }
              }}
              placeholder="sk-..."
              aria-label="DeepSeek API Key"
              aria-invalid={Boolean(keyError)}
              autoComplete="off"
              spellCheck={false}
              className="h-11 rounded-2xl pr-11 font-mono text-[13px]"
            />
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute right-1.5 top-1/2 size-8 -translate-y-1/2 rounded-lg"
              aria-label={showKey ? '隐藏 API Key' : '显示 API Key'}
              title={showKey ? '隐藏' : '显示'}
              onClick={() => setShowKey((value) => !value)}
            >
              {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </Button>
          </div>
          {keyError ? (
            <div className="flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2 text-xs leading-relaxed text-danger">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{keyError}</span>
            </div>
          ) : null}
          {keyOk ? (
            <div className="flex items-center gap-2 rounded-xl bg-success-soft px-3 py-2 text-xs font-medium text-success">
              <Check className="size-3.5" aria-hidden="true" />
              验证通过，新密钥已用系统加密保存。
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              loading={verifying}
              disabled={!keyInput.trim()}
              onClick={() => void submitKey()}
            >
              <KeyRound className="size-3.5" />
              验证并保存
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => onOpenExternal(API_KEY_URL)}
            >
              去开放平台获取 API Key
              <ExternalLink className="size-3.5" />
            </Button>
          </div>
        </div>
      </Section>

      {settings.apiKeySource === 'settings' ? (
        <Section title="移除密钥" description="只移除本机保存的密钥，不会在 DeepSeek 平台作废它。">
          <Button variant="ghost-danger" size="sm" onClick={() => setRemoveOpen(true)}>
            <Trash2 className="size-3.5" />
            移除本机保存的 API Key
          </Button>
        </Section>
      ) : null}

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-panel/35 p-4">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="text-[11.5px] leading-relaxed text-muted">
          密钥只在主进程落盘，使用 Electron safeStorage（Windows 上为 DPAPI）加密后写入
          <span className="font-mono text-foreground-soft"> userData/settings.json</span>
          ；渲染层、日志、备份导出和错误提示都不会包含明文密钥。
        </div>
      </div>

      <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>移除本机保存的 API Key？</AlertDialogTitle>
            <AlertDialogDescription>
              移除后需要重新填入密钥才能继续对话；如果设置了环境变量 DEEPSEEK_API_KEY，将自动改用环境变量。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="secondary" size="sm">
                取消
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setRemoveOpen(false)
                  void onClearApiKey().then(() => onToast({ tone: 'success', title: '已移除本机保存的 API Key' }))
                }}
              >
                移除密钥
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function DataPanel({
  onExport,
  onImport,
  onClearChats,
  onToast
}: {
  onExport: () => void
  onImport: (text: string) => Promise<void>
  onClearChats: () => Promise<void>
  onToast: SettingsDialogProps['onToast']
}) {
  const fileRef = React.useRef<HTMLInputElement>(null)
  const [pendingImport, setPendingImport] = React.useState<{ name: string; text: string; count: number } | null>(null)
  const [clearOpen, setClearOpen] = React.useState(false)
  const [importing, setImporting] = React.useState(false)
  const [clearing, setClearing] = React.useState(false)

  const pickImport = async (files: File[]) => {
    const file = files[0]
    if (!file) return
    if (file.size > 30 * 1024 * 1024) {
      onToast({ tone: 'error', title: '备份文件过大', description: '请选择 30 MB 以内的 JSON 备份文件。' })
      return
    }
    try {
      const text = await file.text()
      const conversations = parseBackup(text)
      setPendingImport({ name: file.name, text, count: conversations.length })
    } catch (error) {
      onToast({ tone: 'error', title: '无法导入备份', description: errorMessage(error) })
    }
  }

  const confirmImport = async () => {
    if (!pendingImport || importing) return
    setImporting(true)
    try {
      await onImport(pendingImport.text)
      setPendingImport(null)
      onToast({ tone: 'success', title: '备份已导入', description: '原有会话已替换为备份内容。' })
    } catch (error) {
      onToast({ tone: 'error', title: '导入失败', description: errorMessage(error) })
    } finally {
      setImporting(false)
    }
  }

  const confirmClear = async () => {
    if (clearing) return
    setClearing(true)
    try {
      await onClearChats()
      setClearOpen(false)
      onToast({ tone: 'success', title: '已删除全部对话' })
    } finally {
      setClearing(false)
    }
  }

  const rows = [
    {
      icon: <Download className="size-4" />,
      tone: 'primary' as const,
      title: '导出全部对话',
      description: '生成 JSON 备份文件，包含所有会话与消息，不包含 API Key 与设置。',
      action: (
        <Button variant="secondary" size="sm" onClick={onExport}>
          导出备份
        </Button>
      )
    },
    {
      icon: <Upload className="size-4" />,
      tone: 'accent' as const,
      title: '导入备份',
      description: '支持本应用导出的 v1 JSON 备份；导入会覆盖当前全部会话。',
      action: (
        <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
          选择备份文件
        </Button>
      )
    },
    {
      icon: <Trash2 className="size-4" />,
      tone: 'danger' as const,
      title: '删除全部对话',
      description: '清空本机所有历史对话与附件记录，不影响 API Key 与偏好设置。',
      action: (
        <Button variant="ghost-danger" size="sm" onClick={() => setClearOpen(true)}>
          删除全部
        </Button>
      )
    }
  ]

  return (
    <>
      <Section title="本地数据" description="所有对话保存在本机 IndexedDB，不会上传到任何第三方服务器；删除后无法恢复。">
        <div className="flex flex-col gap-2.5">
          {rows.map((row) => (
            <div
              key={row.title}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-panel/35 p-3.5"
            >
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-xl',
                  row.tone === 'primary' && 'bg-primary-soft text-primary',
                  row.tone === 'accent' && 'bg-accent-soft text-accent',
                  row.tone === 'danger' && 'bg-danger-soft text-danger'
                )}
              >
                {row.icon}
              </span>
              <div className="min-w-[200px] flex-1">
                <div className="text-[13px] font-semibold text-foreground">{row.title}</div>
                <div className="mt-0.5 text-xs leading-relaxed text-muted">{row.description}</div>
              </div>
              {row.action}
            </div>
          ))}
        </div>
      </Section>

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-panel/35 p-4">
        <FileJson className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="text-[11.5px] leading-relaxed text-muted">
          备份格式为 <span className="font-mono text-foreground-soft">{'{ app: "deepseek-desktop", version: 1, conversations: [...] }'}</span>
          。导入前会校验格式，任意一条会话损坏都会整体拒绝，不会部分覆盖。
        </div>
      </div>

      <FileInput ref={fileRef} accept=".json,application/json" onFiles={(files) => void pickImport(files)} />

      <AlertDialog
        open={pendingImport !== null}
        onOpenChange={(open) => {
          if (!open) setPendingImport(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>导入并覆盖当前全部对话？</AlertDialogTitle>
            <AlertDialogDescription>
              即将从「{pendingImport?.name}」导入 {pendingImport?.count ?? 0} 个会话。当前本机的全部会话会被替换且无法恢复，建议先导出备份。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="secondary" size="sm">
                取消
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button variant="default" size="sm" loading={importing} onClick={() => void confirmImport()}>
                覆盖并导入
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除全部对话？</AlertDialogTitle>
            <AlertDialogDescription>
              本机保存的所有历史对话与附件记录都会被清空，且无法恢复；API Key 与偏好设置不受影响。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="secondary" size="sm">
                取消
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button variant="danger" size="sm" loading={clearing} onClick={() => void confirmClear()}>
                全部删除
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function AboutPanel({ info, onOpenExternal }: { info: AppInfo; onOpenExternal: (url: string) => void }) {
  const links = [
    { icon: <Star className="size-4" />, label: 'GitHub 仓库', hint: '查看源码、提交 Issue 或 Star 支持', url: REPO_URL },
    { icon: <Download className="size-4" />, label: '发布页与更新日志', hint: '下载最新安装包与历史版本', url: RELEASES_URL },
    { icon: <MessageCircle className="size-4" />, label: '问题反馈', hint: '报告 Bug 或提出功能建议', url: ISSUES_URL },
    { icon: <BookOpen className="size-4" />, label: 'DeepSeek API 文档', hint: '模型、联网工具与计费说明', url: 'https://api-docs.deepseek.com/zh-cn/' }
  ]
  return (
    <>
      <div className="flex flex-col items-center rounded-3xl border border-border bg-panel/35 px-5 py-6 text-center">
        <div className="relative mb-3">
          <div className="absolute inset-0 -z-10 rounded-2xl bg-primary/25 blur-xl" />
          <LogoMark size={58} />
        </div>
        <div className="font-display text-lg font-semibold tracking-tight text-foreground">DeepSeek Desktop</div>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
          <Badge variant="outline">v{info.version}</Badge>
          <Badge variant="neutral">MIT License</Badge>
          <Badge variant="accent">非官方开源项目</Badge>
        </div>
        <div className="mt-3 text-xs leading-relaxed text-muted">
          作者：<span className="font-semibold text-foreground-soft">清欢</span>
          <br />
          一个安静、好看、可自己构建的 DeepSeek API 桌面客户端。
        </div>
      </div>

      <Section title="链接">
        <div className="grid gap-2 sm:grid-cols-2">
          {links.map((link) => (
            <Button
              key={link.url}
              variant="outline"
              className="h-auto w-full items-start justify-start gap-3 whitespace-normal rounded-2xl border p-3.5 text-left hover:bg-panel/50"
              onClick={() => onOpenExternal(link.url)}
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                {link.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-foreground">{link.label}</span>
                <span className="mt-0.5 block text-[11.5px] font-normal leading-relaxed text-muted">{link.hint}</span>
              </span>
              <ExternalLink className="mt-1 size-3.5 shrink-0 text-muted-soft" aria-hidden="true" />
            </Button>
          ))}
        </div>
      </Section>

      <Section title="运行信息">
        <div className="overflow-hidden rounded-2xl border border-border bg-panel/35 text-xs">
          {[
            ['版本', `v${info.version}`],
            ['运行平台', info.platform === 'win32' ? 'Windows' : info.platform === 'darwin' ? 'macOS' : 'Linux'],
            ['API 地址', info.apiOrigin],
            ['接口协议', 'Anthropic 兼容 Messages API（/anthropic/v1/messages）'],
            ['开源协议', 'MIT License © 2026 清欢']
          ].map(([label, value], index) => (
            <div
              key={label}
              className={cn(
                'flex flex-wrap items-center justify-between gap-2 px-4 py-2.5',
                index > 0 && 'border-t border-border/70'
              )}
            >
              <span className="text-muted">{label}</span>
              <span className="break-all font-mono text-[11.5px] text-foreground-soft">{value}</span>
            </div>
          ))}
        </div>
        {info.isCustomBaseUrl ? (
          <div className="flex items-start gap-2 rounded-xl bg-accent-soft px-3 py-2 text-[11.5px] leading-relaxed text-accent">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            当前通过环境变量 DEEPSEEK_BASE_URL 指向自定义 API 地址，仅用于本地测试或自建代理。
          </div>
        ) : null}
      </Section>

      <div className="flex items-start gap-2.5 rounded-2xl border border-warn/25 bg-warn-soft/55 p-4">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />
        <div className="text-[11.5px] leading-relaxed text-muted">
          本项目由清欢独立维护，与 DeepSeek 官方无关，不代表深度求索公司。DeepSeek
          名称仅用于说明所调用的服务；使用 API 产生的费用由你的 DeepSeek 开放平台账户承担。请遵守
          <a
            href="https://cdn.deepseek.com/policies/zh-CN/deepseek-open-platform-terms-of-service.html"
            onClick={(event) => {
              event.preventDefault()
              onOpenExternal('https://cdn.deepseek.com/policies/zh-CN/deepseek-open-platform-terms-of-service.html')
            }}
            className="mx-1 font-medium text-primary underline underline-offset-2"
          >
            开放平台服务协议
          </a>
          。
        </div>
      </div>
    </>
  )
}

export function SettingsDialog({
  open,
  onOpenChange,
  initialTab = 'general',
  settings,
  info,
  onSave,
  onSetApiKey,
  onClearApiKey,
  onExport,
  onImport,
  onClearChats,
  onOpenExternal,
  onToast
}: SettingsDialogProps) {
  const [tab, setTab] = React.useState<SettingsTab>(initialTab)

  React.useEffect(() => {
    if (open) {
      setTab(initialTab)
    }
  }, [open, initialTab])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[600px] max-h-[88vh] max-w-[860px] gap-0 p-0" closeLabel="关闭设置">
        <DialogHeader className="flex-row items-center gap-3 border-b border-border px-6 py-4">
          <LogoMark size={32} />
          <div className="min-w-0">
            <DialogTitle className="text-[16px]">设置</DialogTitle>
            <DialogDescription className="mt-0.5 text-xs">管理外观、默认模型、API Key 与本地数据</DialogDescription>
          </div>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as SettingsTab)}
          orientation="vertical"
          className="flex min-h-0 flex-1"
        >
          <TabsList className="m-4 mr-0 w-[168px] shrink-0 flex-col items-stretch self-start rounded-2xl bg-panel/45 p-1.5">
            <TabsTrigger value="general" className="w-full justify-start">
              <SlidersHorizontal />
              通用与模型
            </TabsTrigger>
            <TabsTrigger value="key" className="w-full justify-start">
              <KeyRound />
              API Key
            </TabsTrigger>
            <TabsTrigger value="data" className="w-full justify-start">
              <Database />
              数据管理
            </TabsTrigger>
            <TabsTrigger value="about" className="w-full justify-start">
              <Info />
              关于
            </TabsTrigger>
          </TabsList>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <TabsContent value="general" className="space-y-7">
              <GeneralPanel settings={settings} onSave={onSave} />
            </TabsContent>
            <TabsContent value="key" className="space-y-7">
              <KeyPanel
                settings={settings}
                onSetApiKey={onSetApiKey}
                onClearApiKey={onClearApiKey}
                onOpenExternal={onOpenExternal}
                onToast={onToast}
              />
            </TabsContent>
            <TabsContent value="data">
              <DataPanel onExport={onExport} onImport={onImport} onClearChats={onClearChats} onToast={onToast} />
            </TabsContent>
            <TabsContent value="about" className="space-y-6">
              <AboutPanel info={info} onOpenExternal={onOpenExternal} />
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
