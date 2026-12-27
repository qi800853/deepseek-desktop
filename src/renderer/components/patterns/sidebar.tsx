import * as React from 'react'
import {
  GitBranch,
  KeyRound,
  MessageSquarePlus,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PencilLine,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings2,
  Star,
  Sun,
  Trash2,
  TriangleAlert,
  X
} from 'lucide-react'
import { REPO_URL, type ResolvedTheme, type ThemePreference } from '@shared/constants'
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
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  ScrollArea
} from '@/components/ui'
import { cn, groupConversations } from '@/lib/utils'
import { Brand } from './brand'

interface SidebarProps {
  conversations: Conversation[]
  activeId: string | null
  collapsed: boolean
  hasApiKey: boolean
  apiKeyMasked: string
  version: string
  theme: ThemePreference
  resolvedTheme: ResolvedTheme
  onToggleCollapse: () => void
  onNewChat: () => void
  onSelect: (id: string) => void
  onRename: (id: string, title: string) => void
  onDelete: (id: string) => void
  onTogglePin: (id: string) => void
  onOpenSettings: () => void
  onQuickTheme: () => void
  onOpenExternal: (url: string) => void
}

function matchesQuery(conversation: Conversation, query: string): boolean {
  const keyword = query.trim().toLowerCase()
  if (!keyword) return true
  if (conversation.title.toLowerCase().includes(keyword)) return true
  return conversation.messages.some((message) => {
    if (message.role === 'user') return message.content.toLowerCase().includes(keyword)
    return message.blocks.some((block) => block.type === 'text' && block.text.toLowerCase().includes(keyword))
  })
}

export function Sidebar({
  conversations,
  activeId,
  collapsed,
  hasApiKey,
  apiKeyMasked,
  version,
  theme,
  resolvedTheme,
  onToggleCollapse,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
  onTogglePin,
  onOpenSettings,
  onQuickTheme,
  onOpenExternal
}: SidebarProps) {
  const [query, setQuery] = React.useState('')
  const [renameTarget, setRenameTarget] = React.useState<Conversation | null>(null)
  const [renameValue, setRenameValue] = React.useState('')
  const [deleteTarget, setDeleteTarget] = React.useState<Conversation | null>(null)

  const filtered = React.useMemo(
    () => conversations.filter((conversation) => matchesQuery(conversation, query)),
    [conversations, query]
  )
  const groups = React.useMemo(() => groupConversations(filtered), [filtered])

  const ThemeIcon = theme === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun
  const themeTitle =
    theme === 'system'
      ? '外观跟随系统，点击切换'
      : resolvedTheme === 'dark'
        ? '当前深海暗色，点击切换浅色'
        : '当前浅色，点击切换深海暗色'

  const openRename = (conversation: Conversation) => {
    setRenameTarget(conversation)
    setRenameValue(conversation.title)
  }
  const confirmRename = () => {
    if (renameTarget && renameValue.trim()) {
      onRename(renameTarget.id, renameValue.trim())
    }
    setRenameTarget(null)
  }

  if (collapsed) {
    return (
      <aside className="flex h-full w-[68px] shrink-0 flex-col items-center border-r border-border/70 bg-surface/55 px-2 pb-3 pt-3.5 backdrop-blur-2xl">
        <div className="app-drag flex w-full justify-center pb-3">
          <Brand compact />
        </div>
        <div className="flex w-full flex-col items-center gap-1.5">
          <Button
            variant="default"
            size="icon"
            className="rounded-2xl"
            aria-label="开启新对话"
            title="开启新对话"
            onClick={onNewChat}
          >
            <Plus className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="展开边栏"
            title="展开边栏"
            onClick={onToggleCollapse}
          >
            <PanelLeftOpen className="size-4" />
          </Button>
        </div>
        <div className="mt-auto flex w-full flex-col items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="切换主题" title={themeTitle} onClick={onQuickTheme}>
            <ThemeIcon className="size-4" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label="设置"
            title="设置"
            onClick={onOpenSettings}
            className="rounded-xl"
          >
            <Settings2 className="size-4" />
          </Button>
        </div>
      </aside>
    )
  }

  return (
    <aside className="flex h-full w-[284px] shrink-0 flex-col border-r border-border/70 bg-surface/55 backdrop-blur-2xl">
      <div className="app-drag flex items-center justify-between gap-2 px-4 pb-2 pt-3.5">
        <Brand />
        <Button
          variant="ghost"
          size="icon-sm"
          className="app-no-drag shrink-0"
          aria-label="收起边栏"
          title="收起边栏"
          onClick={onToggleCollapse}
        >
          <PanelLeftClose className="size-4" />
        </Button>
      </div>

      <div className="flex flex-col gap-2 px-3 pb-1 pt-2">
        <Button
          className="h-10 w-full justify-start gap-2 rounded-2xl px-3.5 text-[13px]"
          onClick={onNewChat}
        >
          <MessageSquarePlus className="size-4" />
          开启新对话
        </Button>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-soft"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索历史对话"
            aria-label="搜索历史对话"
            className="h-9 rounded-xl border-border/70 bg-panel/45 pl-9 pr-8 text-[13px]"
          />
          {query ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute right-1 top-1/2 size-7 -translate-y-1/2 rounded-lg"
              aria-label="清空搜索"
              onClick={() => setQuery('')}
            >
              <X className="size-3.5" />
            </Button>
          ) : null}
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1 px-2.5 py-2">
        {groups.length === 0 ? (
          <div className="mx-1 mt-6 rounded-2xl border border-dashed border-border px-4 py-6 text-center">
            <GitBranch className="mx-auto mb-2 size-4 text-muted-soft" aria-hidden="true" />
            <div className="text-xs font-semibold text-muted">
              {query ? '没有找到匹配的对话' : '还没有历史对话'}
            </div>
            <div className="mt-1 text-[11px] leading-relaxed text-muted-soft">
              {query ? '换个关键词试试' : '发出第一条消息后，对话会自动出现在这里'}
            </div>
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.label} className="mb-1.5">
              <div className="px-2.5 pb-1 pt-2.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-soft">
                {group.label}
              </div>
              <div className="flex flex-col gap-0.5">
                {group.items.map((conversation) => {
                  const active = conversation.id === activeId
                  return (
                    <div
                      key={conversation.id}
                      className={cn(
                        'group relative flex items-center gap-0.5 rounded-xl pr-1 transition-colors duration-200',
                        active ? 'bg-primary-soft' : 'hover:bg-panel/70'
                      )}
                    >
                      {active ? (
                        <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary" />
                      ) : null}
                      <Button
                        variant="ghost"
                        className={cn(
                          'h-auto min-w-0 flex-1 justify-start gap-1.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium hover:bg-transparent',
                          active ? 'pl-3.5 text-foreground hover:text-foreground' : 'text-foreground-soft hover:text-foreground'
                        )}
                        onClick={() => onSelect(conversation.id)}
                        title={conversation.title}
                      >
                        <span className="truncate">{conversation.title}</span>
                        {conversation.pinned ? (
                          <Pin className="size-3 shrink-0 text-primary" aria-label="已置顶" />
                        ) : null}
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className={cn(
                              'size-7 shrink-0 rounded-lg opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100',
                              active && 'opacity-100'
                            )}
                            aria-label={`管理对话：${conversation.title}`}
                          >
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuItem onSelect={() => openRename(conversation)}>
                            <PencilLine />
                            重命名
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => onTogglePin(conversation.id)}>
                            {conversation.pinned ? <PinOff /> : <Pin />}
                            {conversation.pinned ? '取消置顶' : '置顶对话'}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-danger data-[highlighted]:bg-danger-soft data-[highlighted]:text-danger"
                            onSelect={() => setDeleteTarget(conversation)}
                          >
                            <Trash2 />
                            删除对话
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )
                })}
              </div>
            </div>
          ))
        )}
      </ScrollArea>

      <div className="border-t border-border/70 p-2.5">
        <Button
          variant="ghost"
          className="h-auto w-full justify-start gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-panel/70"
          onClick={onOpenSettings}
          title="打开设置"
        >
          <span
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-xl',
              hasApiKey ? 'bg-primary-soft text-primary' : 'bg-warn-soft text-warn'
            )}
          >
            {hasApiKey ? <KeyRound className="size-4" aria-hidden="true" /> : <TriangleAlert className="size-4" aria-hidden="true" />}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-xs font-semibold text-foreground">
              {hasApiKey ? 'API Key 已配置' : '未配置 API Key'}
            </span>
            <span className="mt-0.5 block truncate font-mono text-[10.5px] text-muted-soft">
              {hasApiKey ? apiKeyMasked : '点击前往设置'}
            </span>
          </span>
          <Settings2 className="size-4 shrink-0 text-muted-soft" aria-hidden="true" />
        </Button>

        <div className="mt-1.5 flex items-center gap-1 px-0.5">
          <Button variant="ghost" size="icon-sm" className="size-8 rounded-lg" aria-label="切换主题" title={themeTitle} onClick={onQuickTheme}>
            <ThemeIcon className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="size-8 rounded-lg"
            aria-label="打开 GitHub 仓库"
            title="GitHub 仓库"
            onClick={() => onOpenExternal(REPO_URL)}
          >
            <Star className="size-4" />
          </Button>
          <span className="ml-auto text-[10px] font-medium tracking-wide text-muted-soft">
            v{version} · MIT · 非官方
          </span>
        </div>
      </div>

      <Dialog
        open={renameTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>重命名对话</DialogTitle>
            <DialogDescription>给这段对话起一个更容易记住的名字。</DialogDescription>
          </DialogHeader>
          <div className="px-6 pt-1">
            <Input
              autoFocus
              value={renameValue}
              maxLength={60}
              aria-label="对话标题"
              onChange={(event) => setRenameValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  confirmRename()
                }
              }}
            />
          </div>
          <DialogFooter className="pt-5">
            <DialogClose asChild>
              <Button variant="secondary" size="sm">
                取消
              </Button>
            </DialogClose>
            <Button size="sm" disabled={!renameValue.trim()} onClick={confirmRename}>
              保存名称
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除这个对话？</AlertDialogTitle>
            <AlertDialogDescription>
              「{deleteTarget?.title}」将从本机彻底移除，消息与附件记录无法恢复。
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
                  if (deleteTarget) {
                    onDelete(deleteTarget.id)
                  }
                  setDeleteTarget(null)
                }}
              >
                删除对话
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  )
}
