import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { ChatError, Conversation } from '@shared/types'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

export function platformLabel(): string {
  const ua = navigator.userAgent
  if (/Windows/i.test(ua)) return 'Windows'
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS'
  if (/Linux/i.test(ua)) return 'Linux'
  return 'Desktop'
}

export function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof (error as { message: unknown }).message === 'string') {
    return (error as { message: string }).message
  }
  if (error instanceof Error) {
    return error.message
  }
  return '发生了未知错误，请重试。'
}

export function asChatError(error: unknown): ChatError {
  if (error && typeof error === 'object' && 'code' in error && 'message' in error) {
    return error as ChatError
  }
  return { code: 'unknown', message: errorMessage(error) }
}

export function formatTokens(count: number): string {
  if (count >= 10000) return `${(count / 1000).toFixed(0)}k`
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`
  return String(count)
}

export function formatThinkingDuration(ms: number): string {
  const seconds = Math.max(0.1, ms / 1000)
  if (seconds < 60) {
    return `${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)} 秒`
  }
  const minutes = Math.floor(seconds / 60)
  const rest = Math.round(seconds % 60)
  return `${minutes} 分 ${rest} 秒`
}

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diff = Math.max(0, now - timestamp)
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  const today = startOfDay(now)
  const targetDay = startOfDay(timestamp)
  const dayDiff = Math.round((today - targetDay) / 86400000)
  if (dayDiff === 0) return formatTime(timestamp)
  if (dayDiff === 1) return `昨天 ${formatTime(timestamp)}`
  if (dayDiff < 7) return `${dayDiff} 天前`
  const date = new Date(timestamp)
  if (date.getFullYear() === new Date(now).getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日`
  }
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`
}

export interface ConversationGroup {
  label: string
  items: Conversation[]
}

export function groupConversations(conversations: Conversation[], now = Date.now()): ConversationGroup[] {
  const sorted = [...conversations].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
    return b.updatedAt - a.updatedAt
  })
  const today = startOfDay(now)
  const groups: ConversationGroup[] = [
    { label: '置顶', items: [] },
    { label: '今天', items: [] },
    { label: '昨天', items: [] },
    { label: '7 天内', items: [] },
    { label: '更早', items: [] }
  ]
  for (const conversation of sorted) {
    if (conversation.pinned) {
      groups[0].items.push(conversation)
      continue
    }
    const dayDiff = Math.round((today - startOfDay(conversation.updatedAt)) / 86400000)
    if (dayDiff <= 0) groups[1].items.push(conversation)
    else if (dayDiff === 1) groups[2].items.push(conversation)
    else if (dayDiff < 7) groups[3].items.push(conversation)
    else groups[4].items.push(conversation)
  }
  return groups.filter((group) => group.items.length > 0)
}

export function truncate(text: string, max: number): string {
  const chars = Array.from(text)
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : text
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
