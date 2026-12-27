import type { ChatModel } from './constants'
import type {
  ApiAssistantBlock,
  ApiContentBlock,
  ApiMessage,
  AssistantMessage,
  ChatError,
  ChatMessage,
  ContentBlockStart,
  ReplyBlock,
  ServerToolUseBlock,
  StartChatPayload,
  StreamEvent,
  TextBlock,
  ThinkingBlock,
  TokenUsage,
  UserMessage,
  WebFetchToolResultBlock,
  WebSearchToolResultBlock
} from './types'

export const DEFAULT_SYSTEM_PROMPT = [
  '你是 DeepSeek，一个由深度求索创造的 AI 助手。',
  '请用准确、清晰、诚实的方式回答；默认使用简体中文，用户使用其他语言时跟随用户。',
  '适当使用 Markdown：结构清晰，代码放在带语言标注的代码块中，不要输出未经要求的冗长前言。',
  '不确定时直接说明，不要编造来源。'
].join('\n')

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

export type ReminderPlatform = 'App' | 'Web'

/** latest_reminder 契约：date,weekday(用 language 书写),location,platform('App'|'Web'),language(语言自称)。 */
export function formatLatestReminder(now = new Date(), platform: ReminderPlatform = 'App'): string {
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return `${date},${WEEKDAYS[now.getDay()]},中国,${platform},中文`
}

function hasReadLinkContent(message: AssistantMessage): boolean {
  return message.blocks.some(
    (block) =>
      block.type === 'web_fetch_tool_result' &&
      block.kind === 'read_link' &&
      block.content.type === 'web_fetch_result' &&
      Boolean(block.signature?.trim())
  )
}

export function getAssistantText(message: AssistantMessage): string {
  return message.blocks
    .filter((block): block is TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('')
}

export function isUsableAssistant(message: AssistantMessage): boolean {
  if (message.status !== 'done' && message.status !== 'aborted') {
    return false
  }
  if (message.stopReason === 'refusal') {
    return false
  }
  return getAssistantText(message).trim().length > 0 || hasReadLinkContent(message)
}

function toUserApiMessage(user: UserMessage): Extract<ApiMessage, { role: 'user' }> | null {
  const fileBlocks: ApiContentBlock[] = (user.attachments ?? []).flatMap((attachment) =>
    attachment.fileId
      ? [
          {
            type: attachment.kind === 'image' ? ('image' as const) : ('document' as const),
            source: { type: 'file' as const, file_id: attachment.fileId }
          }
        ]
      : []
  )
  const text = user.content.trim()
  if (fileBlocks.length === 0) {
    return text ? { role: 'user', content: user.content } : null
  }
  const blocks: ApiContentBlock[] = [...fileBlocks]
  if (text) {
    blocks.push({ type: 'text', text: user.content })
  }
  return { role: 'user', content: blocks }
}

function toAssistantApiMessage(message: AssistantMessage): Extract<ApiMessage, { role: 'assistant' }> | null {
  if (!isUsableAssistant(message)) {
    return null
  }
  const content: ApiAssistantBlock[] = []
  const unsignedReadLinks = new Set<string>()
  for (const block of message.blocks) {
    if (
      block.type === 'web_fetch_tool_result' &&
      block.kind === 'read_link' &&
      block.content.type === 'web_fetch_result' &&
      !block.signature?.trim()
    ) {
      unsignedReadLinks.add(block.tool_use_id)
    }
  }

  for (const block of message.blocks) {
    if (block.type === 'text') {
      if (block.text.trim() !== '') {
        content.push({ type: 'text', text: block.text })
      }
      continue
    }
    if (block.type === 'server_tool_use' && block.kind === 'read_link' && !unsignedReadLinks.has(block.id)) {
      const { type, id, name, input, kind } = block
      content.push({ type, id, name, input, kind })
    } else if (
      block.type === 'web_fetch_tool_result' &&
      block.kind === 'read_link' &&
      !unsignedReadLinks.has(block.tool_use_id)
    ) {
      content.push(block)
    }
  }
  const filtered = content.filter((block) => block.type !== 'text' || block.text.trim() !== '')
  return filtered.length > 0 ? { role: 'assistant', content: filtered } : null
}

/**
 * 把本地消息转成 API messages：只保留「用户提问 + 可用回答」成对的轮次，
 * 最后一条尚未回答的用户消息作为本轮提问；latest_reminder 紧挨在最后一条用户消息前。
 */
export function buildRequestMessages(messages: ChatMessage[], reminder?: string): ApiMessage[] {
  const out: ApiMessage[] = []
  let index = 0
  while (index < messages.length) {
    const current = messages[index]
    if (current.role !== 'user') {
      index += 1
      continue
    }
    const next = messages[index + 1]
    if (next?.role === 'assistant') {
      const userParam = toUserApiMessage(current)
      const assistantParam = toAssistantApiMessage(next)
      if (userParam && assistantParam) {
        out.push(userParam, assistantParam)
      }
      index += 2
      continue
    }
    const userParam = toUserApiMessage(current)
    if (userParam) {
      out.push(userParam)
    }
    index += 1
  }
  if (reminder) {
    const lastUserIndex = out.findLastIndex((message) => message.role === 'user')
    if (lastUserIndex >= 0) {
      out.splice(lastUserIndex, 0, { role: 'latest_reminder', content: reminder })
    }
  }
  return out
}

export function hasFileInputs(messages: ApiMessage[]): boolean {
  return messages.some(
    (message) =>
      message.role === 'user' &&
      Array.isArray(message.content) &&
      message.content.some((block) => block.type === 'image' || block.type === 'document')
  )
}

export interface MessageRequestBody {
  model: ChatModel
  system: string
  messages: ApiMessage[]
  thinking: { type: 'enabled' | 'disabled' }
  output_config?: { effort: 'low' | 'high' | 'max' }
  tools?: { type: 'deepseek_web_search' | 'deepseek_read_url'; name: string }[]
  safety_check: { level: 'high' }
  title?: { enabled: boolean }
  stream: true
}

export function buildMessageRequestBody(payload: StartChatPayload): MessageRequestBody {
  const body: MessageRequestBody = {
    model: payload.model,
    system: DEFAULT_SYSTEM_PROMPT,
    messages: payload.messages,
    thinking: payload.thinking === 'off' ? { type: 'disabled' } : { type: 'enabled' },
    safety_check: { level: 'high' },
    stream: true
  }
  if (payload.thinking !== 'off') {
    body.output_config = { effort: payload.thinking }
  }
  if (payload.webSearch) {
    body.tools = [
      { type: 'deepseek_web_search', name: 'deepseek_web_search' },
      { type: 'deepseek_read_url', name: 'deepseek_read_url' }
    ]
  }
  if (payload.title) {
    body.title = { enabled: true }
  }
  return body
}

export function isImageBlockSupported(model: ChatModel): boolean {
  return model !== 'deepseek-v4-pro'
}

// ---------- 流事件合并 ----------

function toReplyBlock(block: ContentBlockStart, now: number): ReplyBlock | null {
  switch (block.type) {
    case 'text':
      return { type: 'text', text: block.text ?? '', citations: block.citations ?? [] }
    case 'thinking':
      return {
        type: 'thinking',
        thinking: block.thinking ?? '',
        signature: block.signature ?? '',
        startedAt: now
      }
    case 'server_tool_use':
    case 'web_search_tool_result':
    case 'web_fetch_tool_result':
      return block
    default:
      return null
  }
}

export function applyStreamEvent(
  reply: AssistantMessage,
  event: StreamEvent,
  now: number,
  blockIndexes: Map<number, number>
): AssistantMessage {
  if (event.type === 'error' || event.type === 'ping' || event.type === 'message_stop') {
    return reply
  }
  const next: AssistantMessage = reply.status === 'streaming' ? reply : { ...reply, status: 'streaming' }

  switch (event.type) {
    case 'message_start':
      return event.message.usage ? { ...next, usage: event.message.usage } : next
    case 'content_block_start': {
      blockIndexes.delete(event.index)
      const block = toReplyBlock(event.content_block, now)
      if (!block) {
        return next
      }
      blockIndexes.set(event.index, next.blocks.length)
      return { ...next, blocks: [...next.blocks, block] }
    }
    case 'content_block_delta': {
      const blockIndex = blockIndexes.get(event.index)
      if (blockIndex === undefined) {
        return next
      }
      const blocks = [...next.blocks]
      const block = blocks[blockIndex]
      const { delta } = event
      if (block.type === 'text' && delta.type === 'text_delta') {
        blocks[blockIndex] = { ...block, text: block.text + delta.text }
      } else if (block.type === 'text' && delta.type === 'citations_delta') {
        blocks[blockIndex] = { ...block, citations: [...(block.citations ?? []), delta.citation] }
      } else if (block.type === 'thinking' && delta.type === 'thinking_delta') {
        blocks[blockIndex] = { ...block, thinking: block.thinking + delta.thinking }
      } else if (block.type === 'thinking' && delta.type === 'signature_delta') {
        blocks[blockIndex] = { ...block, signature: (block.signature ?? '') + delta.signature }
      } else {
        return next
      }
      return { ...next, blocks }
    }
    case 'content_block_stop': {
      const blockIndex = blockIndexes.get(event.index)
      if (blockIndex === undefined) {
        return next
      }
      blockIndexes.delete(event.index)
      const blocks = [...next.blocks]
      const block = blocks[blockIndex]
      if (block.type === 'thinking' && block.endedAt === undefined) {
        blocks[blockIndex] = { ...block, endedAt: now }
        return { ...next, blocks }
      }
      return next
    }
    case 'message_delta':
      return {
        ...next,
        stopReason: event.delta.stop_reason,
        usage: event.usage ?? next.usage
      }
    default:
      return next
  }
}

export function finishAssistant(
  reply: AssistantMessage,
  status: AssistantMessage['status'],
  error?: ChatError,
  now = Date.now()
): AssistantMessage {
  const finalStatus = reply.stopReason === 'refusal' && status === 'done' ? 'refused' : status
  return {
    ...reply,
    status: finalStatus,
    error,
    finishedAt: now,
    blocks: reply.blocks.map((block) =>
      block.type === 'thinking' && block.endedAt === undefined ? { ...block, endedAt: now } : block
    )
  }
}

// ---------- 回答视图 ----------

export interface ReplySource {
  index: number
  url: string
  title: string
  host: string
  siteName?: string | null
  siteIcon?: string | null
  snippet?: string
}

export interface ReplyView {
  markdown: string
  plainText: string
  sources: ReplySource[]
  thinkingMs: number
  hasAnswer: boolean
  refusal: boolean
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

class SourceRegistry {
  readonly list: ReplySource[] = []
  private readonly byUrl = new Map<string, ReplySource>()

  add(input: {
    url: string
    title?: string | null
    siteName?: string | null
    siteIcon?: string | null
    snippet?: string
  }): ReplySource | null {
    if (!input.url || !/^https?:\/\//i.test(input.url)) {
      return null
    }
    const existing = this.byUrl.get(input.url)
    if (existing) {
      if (!existing.siteName && input.siteName) existing.siteName = input.siteName
      if (!existing.siteIcon && input.siteIcon) existing.siteIcon = input.siteIcon
      if (input.snippet && input.snippet.length > (existing.snippet?.length ?? 0)) existing.snippet = input.snippet
      return existing
    }
    const source: ReplySource = {
      index: this.list.length + 1,
      url: input.url,
      title: input.title?.trim() || hostOf(input.url),
      host: hostOf(input.url),
      siteName: input.siteName ?? null,
      siteIcon: input.siteIcon ?? null,
      snippet: input.snippet
    }
    this.byUrl.set(input.url, source)
    this.list.push(source)
    return source
  }
}

function joinTextBlocks(blocks: TextBlock[], registry: SourceRegistry): string {
  let markdown = ''
  for (const block of blocks) {
    const citationIndexes = new Set<number>()
    for (const citation of block.citations ?? []) {
      const source = registry.add({ url: citation.url, title: citation.title })
      if (source) {
        citationIndexes.add(source.index)
      }
    }
    if (citationIndexes.size === 0) {
      markdown += block.text
      continue
    }
    const body = block.text.trimEnd()
    markdown += body
    for (const index of [...citationIndexes].sort((a, b) => a - b)) {
      markdown += `[${index}](citation://${index})`
    }
    markdown += block.text.slice(body.length)
  }
  return markdown
}

export function buildReplyView(message: AssistantMessage): ReplyView {
  const results = new Map<string, WebSearchToolResultBlock | WebFetchToolResultBlock>()
  for (const block of message.blocks) {
    if (block.type === 'web_search_tool_result' || block.type === 'web_fetch_tool_result') {
      results.set(block.tool_use_id, block)
    }
  }

  const registry = new SourceRegistry()
  for (const block of message.blocks) {
    if (block.type === 'server_tool_use') {
      const result = results.get(block.id)
      if (result?.type === 'web_search_tool_result') {
        for (const item of result.content) {
          if (item.type === 'web_search_result') {
            registry.add({
              url: item.url,
              title: item.title,
              siteName: item.site_name,
              siteIcon: item.site_icon,
              snippet: item.snippet
            })
          }
        }
      } else if (result?.type === 'web_fetch_tool_result' && result.content.type === 'web_fetch_result') {
        registry.add({ url: result.content.url, title: result.content.content.title })
      }
    }
  }

  const textBlocks = message.blocks.filter((block): block is TextBlock => block.type === 'text')
  const markdown = joinTextBlocks(textBlocks, registry)
  const plainText = markdown
    .replace(/\[(\d+)\]\(citation:\/\/\d+\)/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim()

  let thinkingMs = 0
  for (const block of message.blocks) {
    if (block.type === 'thinking' && block.endedAt !== undefined) {
      thinkingMs += Math.max(0, block.endedAt - block.startedAt)
    }
  }

  return {
    markdown,
    plainText,
    sources: registry.list,
    thinkingMs,
    hasAnswer: plainText.length > 0,
    refusal: message.stopReason === 'refusal' || message.status === 'refused'
  }
}

export function buildConversationTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned) {
    return '新对话'
  }
  return cleaned.length > 26 ? `${cleaned.slice(0, 26)}…` : cleaned
}

export function totalTokens(usage?: TokenUsage): number {
  if (!usage) {
    return 0
  }
  return (
    (usage.input_tokens ?? 0) +
    (usage.cache_read_input_tokens ?? 0) +
    (usage.cache_creation_input_tokens ?? 0) +
    (usage.output_tokens ?? 0)
  )
}

export type { ServerToolUseBlock, ThinkingBlock }
