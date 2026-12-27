import * as React from 'react'
import {
  CheckCircle2,
  FileSearch,
  FileText,
  Globe,
  Link2,
  Search,
  TriangleAlert
} from 'lucide-react'
import { Badge, Button, Spinner } from '@/components/ui'
import type {
  ReplyBlock,
  ServerToolUseBlock,
  WebFetchToolResultBlock,
  WebSearchResult,
  WebSearchToolResultBlock
} from '@shared/types'
import { cn, hostOf } from '@/lib/utils'

type ToolResultBlock = WebSearchToolResultBlock | WebFetchToolResultBlock

interface ToolStepCardProps {
  tool: ServerToolUseBlock
  result?: ToolResultBlock
  streaming: boolean
  onOpenExternal: (url: string) => void
}

export function findToolResult(blocks: ReplyBlock[], toolId: string): ToolResultBlock | undefined {
  return blocks.find(
    (block): block is ToolResultBlock =>
      (block.type === 'web_search_tool_result' || block.type === 'web_fetch_tool_result') &&
      block.tool_use_id === toolId
  )
}

function SourceFavicon({ icon, host }: { icon?: string | null; host: string }) {
  const [failed, setFailed] = React.useState(false)
  if (!icon || failed) {
    return (
      <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-panel-strong text-[11px] font-bold uppercase text-muted">
        {host.slice(0, 1) || 'S'}
      </span>
    )
  }
  return (
    <img
      src={icon}
      alt=""
      loading="lazy"
      className="size-6 shrink-0 rounded-md border border-border bg-surface object-cover"
      onError={() => setFailed(true)}
    />
  )
}

function SourceCard({ source, onOpenExternal }: { source: WebSearchResult; onOpenExternal: (url: string) => void }) {
  const host = hostOf(source.url)
  return (
    <a
      href={source.url}
      onClick={(event) => {
        event.preventDefault()
        onOpenExternal(source.url)
      }}
      className="group flex min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-surface/80 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface hover:shadow-card"
    >
      <div className="flex items-center gap-2">
        <SourceFavicon icon={source.site_icon} host={host} />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[11.5px] font-semibold text-foreground-soft">{source.site_name || host}</div>
          <div className="truncate text-[10.5px] text-muted-soft">{host}</div>
        </div>
      </div>
      <div className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
        {source.title || source.url}
      </div>
      {source.snippet ? (
        <div className="line-clamp-2 text-[11.5px] leading-relaxed text-muted">{source.snippet}</div>
      ) : null}
    </a>
  )
}

function toolTitle(tool: ServerToolUseBlock): { title: string; subtitle: string; icon: React.ReactNode } {
  const input = tool.input
  if (tool.kind === 'read_link' || input.action === 'read_link') {
    const url = 'url' in input ? input.url : ''
    return { title: '阅读链接', subtitle: hostOf(url), icon: <Link2 className="size-3.5" /> }
  }
  if (input.action === 'open_page') {
    return { title: '深度思考搜索', subtitle: `打开网页 · ${hostOf(input.url)}`, icon: <Globe className="size-3.5" /> }
  }
  if (input.action === 'find_in_page') {
    return {
      title: '深度思考搜索',
      subtitle: `页内查找「${input.pattern}」· ${hostOf(input.url)}`,
      icon: <FileSearch className="size-3.5" />
    }
  }
  const queries = (input.queries ?? []).filter(Boolean)
  const isDeep = tool.kind === 'deep_search'
  const isImage = tool.kind === 'image_search' || tool.kind === 'deep_image_search'
  return {
    title: isDeep ? '深度思考搜索' : isImage ? '图片搜索' : '联网搜索',
    subtitle: queries.length > 0 ? queries.join(' · ') : isImage ? '按图片内容检索相似图片' : '正在理解问题',
    icon: isDeep || isImage ? <FileSearch className="size-3.5" /> : <Search className="size-3.5" />
  }
}

export function ToolStepCard({ tool, result, streaming, onOpenExternal }: ToolStepCardProps) {
  const [expanded, setExpanded] = React.useState(false)
  const { title, subtitle, icon } = toolTitle(tool)
  const pending = !result && streaming
  const done = Boolean(result)

  let body: React.ReactNode = null
  if (result?.type === 'web_search_tool_result') {
    const items = result.content.filter((item): item is WebSearchResult => item.type === 'web_search_result')
    if (items.length === 0) {
      const failed = result.content.some((item) => item.type === 'web_search_tool_result_error')
      body = (
        <div className="flex items-center gap-2 px-3.5 pb-3 text-xs text-muted">
          {failed ? <TriangleAlert className="size-3.5 text-warn" /> : <Search className="size-3.5" />}
          {failed ? '搜索服务暂时不可用，模型会基于已有信息作答。' : '没有找到相关结果，模型会基于已有信息作答。'}
        </div>
      )
    } else {
      const visible = expanded ? items : items.slice(0, 3)
      body = (
        <div className="px-3.5 pb-3.5">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((item, index) => (
              <SourceCard key={`${item.url}-${index}`} source={item} onOpenExternal={onOpenExternal} />
            ))}
          </div>
          {items.length > 3 ? (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 h-7 px-2.5 text-xs"
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? '收起来源' : `展开其余 ${items.length - 3} 条来源`}
            </Button>
          ) : null}
        </div>
      )
    }
  } else if (result?.type === 'web_fetch_tool_result') {
    if (result.content.type === 'web_fetch_result') {
      const page = result.content
      body = (
        <div className="px-3.5 pb-3">
          <a
            href={page.url}
            onClick={(event) => {
              event.preventDefault()
              onOpenExternal(page.url)
            }}
            className="flex items-center gap-2.5 rounded-xl border border-border bg-surface/70 px-3 py-2 transition-colors hover:border-primary/40 hover:bg-surface"
          >
            <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-foreground">
                {page.content.title || hostOf(page.url)}
              </div>
              <div className="truncate text-[11px] text-muted-soft">{hostOf(page.url)}</div>
            </div>
            <Badge variant="neutral" size="sm">
              已阅读
            </Badge>
          </a>
        </div>
      )
    } else {
      body = (
        <div className="flex items-center gap-2 px-3.5 pb-3 text-xs text-muted">
          <TriangleAlert className="size-3.5 text-warn" />
          无法读取这个链接（{result.content.error_code}）。
        </div>
      )
    }
  } else if (pending) {
    body = (
      <div className="flex items-center gap-2 px-3.5 pb-3 text-xs text-muted">
        <Spinner className="size-3.5 text-primary" />
        <span className="shimmer-text">{tool.kind === 'read_link' ? '正在阅读链接…' : '正在检索并整理来源…'}</span>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border/80 bg-panel/35">
      <div className="flex items-center gap-2.5 px-3.5 py-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] font-semibold leading-tight text-foreground-soft">{title}</div>
          <div className="mt-0.5 truncate text-[11px] text-muted-soft">{subtitle}</div>
        </div>
        {pending ? (
          <Spinner className="size-3.5 text-muted" />
        ) : done ? (
          <CheckCircle2 className={cn('size-4 shrink-0 text-success')} aria-label="已完成" />
        ) : null}
      </div>
      {body}
    </div>
  )
}
