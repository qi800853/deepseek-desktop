import * as React from 'react'
import { BrainCircuit, Cpu, Download, Globe2, MoreHorizontal, Trash2 } from 'lucide-react'
import { getModel, getThinkingOption } from '@shared/constants'
import type { Conversation } from '@shared/types'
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui'

interface ChatHeaderProps {
  conversation: Conversation
  busy: boolean
  onExport: () => void
  onDelete: () => void
}

export function ChatHeader({ conversation, busy, onExport, onDelete }: ChatHeaderProps) {
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const model = getModel(conversation.model)
  const thinking = getThinkingOption(conversation.thinking)
  const hasMessages = conversation.messages.length > 0

  return (
    <header className="app-drag relative z-20 flex h-14 shrink-0 items-center gap-3 border-b border-border/60 bg-background/65 pl-5 pr-36 backdrop-blur-xl">
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-[14px] font-semibold tracking-tight text-foreground">
          {conversation.title}
        </h1>
        <div className="mt-1 flex items-center gap-1.5">
          <Badge variant="neutral" className="gap-1 border-border/70 bg-panel/60 px-1.5 py-0 text-[10px] font-semibold text-muted">
            <Cpu className="size-2.5" aria-hidden="true" />
            {model.shortName}
          </Badge>
          <Badge variant="neutral" className="gap-1 border-border/70 bg-panel/60 px-1.5 py-0 text-[10px] font-semibold text-muted">
            <BrainCircuit className="size-2.5" aria-hidden="true" />
            {conversation.thinking === 'off' ? '不思考' : `思考 ${thinking.label}`}
          </Badge>
          {conversation.webSearch ? (
            <Badge variant="accent" className="gap-1 px-1.5 py-0 text-[10px] font-semibold">
              <Globe2 className="size-2.5" aria-hidden="true" />
              联网
            </Badge>
          ) : null}
          {busy ? (
            <span className="ml-0.5 inline-flex items-center gap-1 text-[10.5px] font-medium text-primary">
              <span className="size-1.5 animate-pulse rounded-full bg-primary" />
              生成中
            </span>
          ) : null}
        </div>
      </div>

      <div className="app-no-drag flex items-center gap-1">
        {hasMessages ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="size-8 rounded-lg"
                aria-label="对话操作"
                title="对话操作"
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onSelect={onExport}>
                <Download />
                导出为 Markdown
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={busy}
                className="text-danger data-[highlighted]:bg-danger-soft data-[highlighted]:text-danger"
                onSelect={() => {
                  if (!busy) setConfirmOpen(true)
                }}
              >
                <Trash2 />
                删除对话
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除这个对话？</AlertDialogTitle>
            <AlertDialogDescription>
              「{conversation.title}」将从本机彻底移除，消息与附件记录无法恢复。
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
                  setConfirmOpen(false)
                  onDelete()
                }}
              >
                删除对话
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </header>
  )
}
