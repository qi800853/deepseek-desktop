import * as React from 'react'
import {
  ArrowUp,
  BrainCircuit,
  Check,
  ChevronDown,
  Cpu,
  FileText,
  Globe2,
  Image as ImageIcon,
  Mic,
  Paperclip,
  PencilLine,
  Square,
  TriangleAlert,
  X
} from 'lucide-react'
import {
  getModel,
  getThinkingOption,
  MODELS,
  THINKING_OPTIONS,
  type ChatModel,
  type ThinkingEffort
} from '@shared/constants'
import type { Attachment, Conversation } from '@shared/types'
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  FileInput,
  Spinner,
  Textarea
} from '@/components/ui'
import { useAppStore } from '@/stores/appStore'
import { FILE_ACCEPT, MAX_ATTACHMENTS, prepareFile, type PreparedUpload } from '@/lib/attachments'
import { blobToWav16k } from '@/lib/audio'
import { cn, errorMessage, formatBytes } from '@/lib/utils'

type ConfigPatch = Partial<Pick<Conversation, 'model' | 'thinking' | 'webSearch'>>

interface ComposerProps {
  conversationId: string
  model: ChatModel
  thinking: ThinkingEffort
  webSearch: boolean
  onConfigChange: (patch: ConfigPatch) => void
  draft: string
  onDraftChange: (text: string) => void
  editing: boolean
  onCancelEdit: () => void
  busy: boolean
  hasApiKey: boolean
  onSend: (text: string, attachments: Attachment[]) => Promise<void>
  onStop: () => void
  onOpenSettings: () => void
}

export function Composer({
  conversationId,
  model,
  thinking,
  webSearch,
  onConfigChange,
  draft,
  onDraftChange,
  editing,
  onCancelEdit,
  busy,
  hasApiKey,
  onSend,
  onStop,
  onOpenSettings
}: ComposerProps) {
  const toast = useAppStore((state) => state.toast)
  const [attachments, setAttachments] = React.useState<Attachment[]>([])
  const [dragOver, setDragOver] = React.useState(false)
  const [recording, setRecording] = React.useState(false)
  const [transcribing, setTranscribing] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const recorderRef = React.useRef<{ recorder: MediaRecorder; stream: MediaStream } | null>(null)
  const stopTimerRef = React.useRef<number | null>(null)
  const draftRef = React.useRef(draft)
  draftRef.current = draft

  const modelInfo = getModel(model)
  const thinkingInfo = getThinkingOption(thinking)
  const uploading = attachments.some((attachment) => attachment.status === 'uploading')
  const readyAttachments = attachments.filter((attachment) => attachment.status === 'ready' && attachment.fileId)
  const hasUnsupportedImages = !modelInfo.supportsVision && readyAttachments.some((attachment) => attachment.kind === 'image')
  const canSend = Boolean(draft.trim() || readyAttachments.length > 0) && !uploading && !hasUnsupportedImages && !recording

  React.useEffect(() => {
    setAttachments([])
    setDragOver(false)
  }, [conversationId])

  React.useEffect(() => {
    const element = textareaRef.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 200)}px`
  }, [draft])

  React.useEffect(() => {
    if (editing) {
      textareaRef.current?.focus()
    }
  }, [editing])

  const stopRecordingTracks = React.useCallback(() => {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current)
      stopTimerRef.current = null
    }
    const current = recorderRef.current
    if (current) {
      current.stream.getTracks().forEach((track) => track.stop())
      recorderRef.current = null
    }
  }, [])

  React.useEffect(() => {
    return () => {
      const current = recorderRef.current
      if (current && current.recorder.state !== 'inactive') {
        current.recorder.onstop = null
        current.recorder.stop()
      }
      stopRecordingTracks()
    }
  }, [stopRecordingTracks])

  const uploadAll = async (preparedList: PreparedUpload[]) => {
    const initial: Attachment[] = preparedList.map((prepared) => ({
      id: prepared.id,
      kind: prepared.kind,
      name: prepared.name,
      mimeType: prepared.mimeType,
      size: prepared.size,
      previewUrl: prepared.previewUrl,
      status: 'uploading'
    }))
    setAttachments((previous) => [...previous, ...initial])
    await Promise.all(
      preparedList.map(async (prepared) => {
        try {
          const result = await window.deepseekDesktop.uploadFile(prepared.request)
          if (result.ok) {
            setAttachments((previous) =>
              previous.map((attachment) =>
                attachment.id === prepared.id
                  ? { ...attachment, fileId: result.value.fileId, status: 'ready' }
                  : attachment
              )
            )
            return
          }
          const message = result.error.message
          setAttachments((previous) =>
            previous.map((attachment) =>
              attachment.id === prepared.id ? { ...attachment, status: 'error', error: message } : attachment
            )
          )
          if (result.error.code === 'invalid_key') {
            toast({ tone: 'error', title: '上传失败', description: message })
          }
        } catch (error) {
          const message = errorMessage(error)
          setAttachments((previous) =>
            previous.map((attachment) =>
              attachment.id === prepared.id ? { ...attachment, status: 'error', error: message } : attachment
            )
          )
        }
      })
    )
  }

  const addFiles = async (files: File[]) => {
    if (files.length === 0) return
    if (!hasApiKey) {
      toast({ tone: 'info', title: '请先配置 API Key', description: '上传文件需要先填入 DeepSeek API Key。' })
      onOpenSettings()
      return
    }
    const slots = MAX_ATTACHMENTS - attachments.length
    if (slots <= 0) {
      toast({ tone: 'info', title: `最多添加 ${MAX_ATTACHMENTS} 个附件` })
      return
    }
    const selected = files.slice(0, slots)
    if (files.length > slots) {
      toast({ tone: 'info', title: `本次只添加前 ${slots} 个文件`, description: `单条消息最多 ${MAX_ATTACHMENTS} 个附件。` })
    }
    const prepared: PreparedUpload[] = []
    for (const file of selected) {
      try {
        prepared.push(await prepareFile(file))
      } catch (error) {
        toast({ tone: 'error', title: '无法添加文件', description: errorMessage(error) })
      }
    }
    if (prepared.length > 0) {
      void uploadAll(prepared)
    }
  }

  const removeAttachment = (id: string) => {
    setAttachments((previous) => previous.filter((attachment) => attachment.id !== id))
  }

  const submit = async () => {
    if (busy || uploading || recording) return
    if (!hasApiKey) {
      toast({ tone: 'info', title: '请先配置 API Key', description: '在设置里填入 DeepSeek API Key 后即可开始对话。' })
      onOpenSettings()
      return
    }
    if (!draft.trim() && readyAttachments.length === 0) return
    if (hasUnsupportedImages) {
      toast({ tone: 'error', title: '当前模型不支持图片', description: '请切换到 DeepSeek V4.1 Flash，或移除图片后再发送。' })
      return
    }
    const files = readyAttachments
    setAttachments([])
    await onSend(draft, files)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (!busy) {
        void submit()
      }
    }
  }

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData.files)
    if (files.length > 0) {
      event.preventDefault()
      void addFiles(files)
    }
  }

  const startRecording = async () => {
    if (!hasApiKey) {
      toast({ tone: 'info', title: '请先配置 API Key', description: '语音输入需要先填入 DeepSeek API Key。' })
      onOpenSettings()
      return
    }
    if (transcribing) return
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      toast({ tone: 'error', title: '当前环境不支持录音' })
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onstop = async () => {
        stopRecordingTracks()
        setRecording(false)
        if (chunks.length === 0) return
        setTranscribing(true)
        try {
          const wav = await blobToWav16k(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
          const result = await window.deepseekDesktop.recognizeSpeech(wav)
          if (!result.ok) {
            throw result.error
          }
          const text = result.value.text.trim()
          if (text) {
            const current = draftRef.current
            onDraftChange(current && !/\s$/.test(current) ? `${current} ${text}` : `${current}${text}`)
            toast({ tone: 'success', title: '语音已转写为文字' })
          } else {
            toast({ tone: 'info', title: '没有识别到清晰的语音', description: '请靠近麦克风再试一次。' })
          }
        } catch (error) {
          toast({ tone: 'error', title: '语音识别失败', description: errorMessage(error) })
        } finally {
          setTranscribing(false)
        }
      }
      recorder.start()
      recorderRef.current = { recorder, stream }
      setRecording(true)
      stopTimerRef.current = window.setTimeout(() => {
        if (recorder.state !== 'inactive') {
          recorder.stop()
        }
      }, 110_000)
    } catch {
      toast({ tone: 'error', title: '无法使用麦克风', description: '请在系统设置中允许麦克风权限后重试。' })
    }
  }

  const toggleRecording = () => {
    if (transcribing) return
    if (recording) {
      const current = recorderRef.current
      if (current && current.recorder.state !== 'inactive') {
        current.recorder.stop()
      }
      return
    }
    void startRecording()
  }

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragOver(false)
    }
  }

  return (
    <div className="relative z-10 shrink-0 px-4 pb-4 md:px-6">
      <div className="mx-auto w-full max-w-[820px]">
        <div
          className={cn(
            'relative rounded-[26px] border bg-surface/90 shadow-float backdrop-blur-xl transition-all duration-200',
            dragOver ? 'border-primary ring-4 ring-primary/15' : 'border-border-strong/70 focus-within:border-primary/55 focus-within:ring-4 focus-within:ring-primary/10'
          )}
          onDragEnter={(event) => {
            event.preventDefault()
            setDragOver(true)
          }}
          onDragOver={(event) => {
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
          }}
          onDragLeave={handleDragLeave}
          onDrop={(event) => {
            event.preventDefault()
            setDragOver(false)
            void addFiles(Array.from(event.dataTransfer.files))
          }}
        >
          {dragOver ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center gap-2 rounded-[26px] border-2 border-dashed border-primary bg-primary-soft/90 text-sm font-semibold text-primary backdrop-blur-sm">
              <Paperclip className="size-4" />
              松开即可添加文件
            </div>
          ) : null}

          {editing ? (
            <div className="flex items-center gap-2 px-4 pt-3">
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-primary-soft px-3 py-1.5 text-xs font-medium text-primary">
                <PencilLine className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">正在编辑消息，发送后会替换原提问及之后的回答</span>
              </div>
              <Button variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-xs" onClick={onCancelEdit}>
                取消编辑
              </Button>
            </div>
          ) : null}

          {attachments.length > 0 ? (
            <div className="flex flex-wrap gap-2 px-4 pt-3">
              {attachments.map((attachment) => {
                const failed = attachment.status === 'error'
                if (attachment.kind === 'image' && attachment.previewUrl) {
                  return (
                    <div
                      key={attachment.id}
                      className={cn(
                        'group relative size-[72px] overflow-hidden rounded-xl border bg-panel',
                        failed ? 'border-danger/50' : 'border-border'
                      )}
                      title={failed ? attachment.error : attachment.name}
                    >
                      <img src={attachment.previewUrl} alt={attachment.name} className="size-full object-cover" />
                      {attachment.status === 'uploading' ? (
                        <span className="absolute inset-0 flex items-center justify-center bg-overlay text-primary-foreground backdrop-blur-[1px]">
                          <Spinner className="size-4" />
                        </span>
                      ) : null}
                      {failed ? (
                        <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-danger px-1 py-0.5 text-[10px] font-semibold text-primary-foreground">
                          <TriangleAlert className="size-3" />
                          上传失败
                        </span>
                      ) : null}
                      <Button
                        variant="secondary"
                        size="icon-sm"
                        className="absolute right-1 top-1 size-5 rounded-full border-border-strong bg-surface/95 p-0 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                        aria-label={`移除 ${attachment.name}`}
                        onClick={() => removeAttachment(attachment.id)}
                      >
                        <X className="size-3" />
                      </Button>
                    </div>
                  )
                }
                return (
                  <div
                    key={attachment.id}
                    className={cn(
                      'flex max-w-[260px] items-center gap-2 rounded-xl border px-2.5 py-2',
                      failed ? 'border-danger/40 bg-danger-soft/50' : 'border-border bg-panel/60'
                    )}
                    title={failed ? attachment.error : attachment.name}
                  >
                    <span
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-lg',
                        failed ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary'
                      )}
                    >
                      {failed ? (
                        <TriangleAlert className="size-4" aria-hidden="true" />
                      ) : attachment.kind === 'image' ? (
                        <ImageIcon className="size-4" aria-hidden="true" />
                      ) : (
                        <FileText className="size-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="max-w-[150px] truncate text-xs font-semibold text-foreground">
                        {attachment.name}
                      </div>
                      <div className={cn('mt-0.5 text-[10.5px]', failed ? 'text-danger' : 'text-muted-soft')}>
                        {failed ? '上传失败，移除后重试' : attachment.status === 'uploading' ? '上传解析中…' : formatBytes(attachment.size)}
                      </div>
                    </div>
                    {attachment.status === 'uploading' ? <Spinner className="size-3.5 shrink-0 text-muted" /> : null}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="size-6 shrink-0 rounded-md"
                      aria-label={`移除 ${attachment.name}`}
                      onClick={() => removeAttachment(attachment.id)}
                    >
                      <X className="size-3.5" />
                    </Button>
                  </div>
                )
              })}
            </div>
          ) : null}

          <Textarea
            ref={textareaRef}
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            rows={1}
            placeholder={
              recording
                ? '正在录音，点击麦克风结束…'
                : transcribing
                  ? '正在识别语音…'
                  : busy
                    ? '正在生成回答，可以先输入下一条问题…'
                    : editing
                      ? '修改你的问题…'
                      : '给 DeepSeek 发送消息'
            }
            aria-label="输入消息"
            className="max-h-[200px] min-h-[54px] w-full resize-none rounded-none border-0 bg-transparent px-4 pb-2 pt-3.5 text-[15px] leading-relaxed shadow-none hover:border-0 focus-visible:border-0 focus-visible:ring-0"
          />

          {hasUnsupportedImages ? (
            <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl bg-warn-soft px-3 py-1.5 text-[11.5px] leading-relaxed text-warn">
              <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
              {modelInfo.name} 暂不支持图片输入，请切换为 Flash 或移除图片。
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-1.5 px-3 pb-3 pt-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="secondary"
                  size="pill"
                  className="h-8 gap-1.5 rounded-full border-border bg-panel/60 px-2.5 text-xs"
                  title="切换模型"
                  aria-label={`当前模型 ${modelInfo.name}，点击切换`}
                >
                  <Cpu className="size-3.5 text-primary" aria-hidden="true" />
                  <span className="font-semibold">{modelInfo.shortName}</span>
                  <ChevronDown className="size-3 opacity-60" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top" className="w-[320px] p-2">
                <DropdownMenuLabel>选择模型</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={model}
                  onValueChange={(value) => onConfigChange({ model: value as ChatModel })}
                >
                  {MODELS.map((item) => (
                    <DropdownMenuRadioItem key={item.id} value={item.id} className="items-start py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 font-semibold text-foreground">
                          <span>{item.name}</span>
                          <Badge variant={item.id === model ? 'default' : 'neutral'} size="sm">
                            {item.badge}
                          </Badge>
                        </div>
                        <div className="mt-1 text-[11.5px] font-normal leading-relaxed text-muted">
                          {item.description}
                        </div>
                      </div>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant={thinking === 'off' ? 'secondary' : 'subtle'}
                  size="pill"
                  className={cn(
                    'h-8 gap-1.5 rounded-full border px-2.5 text-xs',
                    thinking === 'off' ? 'border-border bg-panel/60' : 'border-primary/20'
                  )}
                  title="调整思考深度"
                  aria-label={`思考深度 ${thinkingInfo.label}，点击调整`}
                >
                  <BrainCircuit className="size-3.5" aria-hidden="true" />
                  <span className="font-semibold">深度思考</span>
                  <span
                    className={cn(
                      'rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none',
                      thinking === 'off' ? 'bg-panel-strong text-muted' : 'bg-primary/15 text-primary'
                    )}
                  >
                    {thinking === 'off' ? '关' : thinkingInfo.label}
                  </span>
                  <ChevronDown className="size-3 opacity-60" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top" className="w-[300px] p-2">
                <DropdownMenuLabel>思考强度</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={thinking}
                  onValueChange={(value) => onConfigChange({ thinking: value as ThinkingEffort })}
                >
                  {THINKING_OPTIONS.map((option) => (
                    <DropdownMenuRadioItem key={option.value} value={option.value} className="items-start py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 font-semibold text-foreground">
                          <span>{option.value === 'off' ? '关闭思考' : `思考 · ${option.label}`}</span>
                        </div>
                        <div className="mt-0.5 text-[11.5px] font-normal leading-relaxed text-muted">
                          {option.description}
                        </div>
                      </div>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant={webSearch ? 'subtle' : 'secondary'}
              size="pill"
              aria-pressed={webSearch}
              title={webSearch ? '关闭联网搜索' : '开启联网搜索，让 DeepSeek 检索最新资料并附来源'}
              onClick={() => onConfigChange({ webSearch: !webSearch })}
              className={cn(
                'h-8 gap-1.5 rounded-full border px-2.5 text-xs',
                webSearch ? 'border-primary/20' : 'border-border bg-panel/60'
              )}
            >
              <Globe2 className="size-3.5" aria-hidden="true" />
              <span className="font-semibold">联网搜索</span>
              {webSearch ? <Check className="size-3" aria-hidden="true" /> : null}
            </Button>

            {hasUnsupportedImages ? (
              <Badge variant="warning" className="ml-1">
                图片与 Pro 不兼容
              </Badge>
            ) : null}

            <div className="ml-auto flex items-center gap-1">
              {recording ? (
                <span className="mr-1 inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2 py-1 text-[11px] font-semibold text-danger">
                  <span className="size-1.5 animate-pulse rounded-full bg-danger" />
                  录音中
                </span>
              ) : null}
              <Button
                variant={recording ? 'danger' : 'ghost'}
                size="icon-sm"
                className={cn('size-8 rounded-full', recording && 'animate-glow-pulse')}
                aria-label={recording ? '结束录音' : transcribing ? '正在识别语音' : '语音输入'}
                title={recording ? '结束录音' : transcribing ? '正在识别语音' : '语音输入'}
                disabled={transcribing}
                onClick={toggleRecording}
              >
                {transcribing ? (
                  <Spinner className="size-4" />
                ) : recording ? (
                  <Square className="size-3.5 fill-current" />
                ) : (
                  <Mic className="size-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="size-8 rounded-full"
                aria-label="上传文件"
                title="上传图片、PDF、Word、PPT、文本或表格"
                onClick={() => {
                  if (!hasApiKey) {
                    toast({ tone: 'info', title: '请先配置 API Key', description: '上传文件需要先填入 DeepSeek API Key。' })
                    onOpenSettings()
                    return
                  }
                  fileInputRef.current?.click()
                }}
              >
                <Paperclip className="size-4" />
              </Button>
              {busy ? (
                <Button
                  size="icon"
                  className="ml-1 size-9 rounded-full shadow-[0_12px_28px_-14px_var(--primary)]"
                  aria-label="停止生成"
                  title="停止生成"
                  onClick={onStop}
                >
                  <Square className="size-3.5 fill-current" />
                </Button>
              ) : (
                <Button
                  size="icon"
                  className="ml-1 size-9 rounded-full shadow-[0_12px_28px_-14px_var(--primary)]"
                  aria-label="发送消息"
                  title="发送消息（Enter）"
                  disabled={!canSend}
                  onClick={() => void submit()}
                >
                  <ArrowUp className="size-[18px]" strokeWidth={2.4} />
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-2 text-center text-[10.5px] leading-relaxed text-muted-soft">
          Enter 发送 · Shift + Enter 换行 · 内容由 AI 生成，请仔细甄别
        </div>

        <FileInput
          ref={fileInputRef}
          accept={FILE_ACCEPT}
          multiple
          onFiles={(files) => void addFiles(files)}
        />
      </div>
    </div>
  )
}
