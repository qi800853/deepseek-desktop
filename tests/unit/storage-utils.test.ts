import { describe, expect, it } from 'vitest'
import type { Conversation } from '../../src/shared/types'
import {
  exportConversationMarkdown,
  parseBackup,
  serializeBackup
} from '../../src/renderer/lib/storage'
import {
  formatBytes,
  formatRelativeTime,
  formatTokens,
  groupConversations,
  hostOf,
  truncate
} from '../../src/renderer/lib/utils'

const conversation = (overrides: Partial<Conversation> = {}): Conversation => ({
  id: 'conv_1',
  title: '测试对话',
  createdAt: 1000,
  updatedAt: 1000,
  model: 'deepseek-flash',
  thinking: 'high',
  webSearch: true,
  messages: [
    { id: 'm1', role: 'user', content: '你好', createdAt: 1000, attachments: [{ id: 'a1', kind: 'image', name: 'a.png', mimeType: 'image/png', size: 10, status: 'ready' }] },
    {
      id: 'm2',
      role: 'assistant',
      blocks: [{ type: 'text', text: '你好，有什么可以帮你？' }],
      status: 'done',
      createdAt: 1001,
      model: 'deepseek-flash',
      thinking: 'high',
      webSearch: true
    }
  ],
  ...overrides
})

describe('backup serialization', () => {
  it('round-trips non-empty conversations and excludes empty ones', () => {
    const nonEmpty = conversation()
    const empty = conversation({ id: 'conv_empty', title: '新对话', messages: [] })
    const serialized = serializeBackup([nonEmpty, empty])
    const parsed = JSON.parse(serialized) as { app: string; version: number; conversations: unknown[] }
    expect(parsed.app).toBe('deepseek-desktop')
    expect(parsed.version).toBe(1)
    expect(parsed.conversations).toHaveLength(1)
    expect(serializeBackup([nonEmpty, empty])).not.toContain('sk-')
    expect(parseBackup(serialized)).toEqual([nonEmpty])
  })

  it('rejects malformed, foreign, or partially corrupted backups', () => {
    expect(() => parseBackup('not json')).toThrowError('不是有效的 JSON')
    expect(() => parseBackup(JSON.stringify({ app: 'other', version: 1, conversations: [] }))).toThrowError('不是 DeepSeek Desktop')
    const corrupted = JSON.parse(serializeBackup([conversation()])) as { conversations: Array<Record<string, unknown>> }
    corrupted.conversations[0].messages = [{ id: 'x', role: 'assistant', blocks: 'nope', createdAt: 1, status: 'done' }]
    expect(() => parseBackup(JSON.stringify(corrupted))).toThrowError('不完整或已损坏')
  })
})

describe('conversation markdown export', () => {
  it('includes title, messages and attachment names', () => {
    const markdown = exportConversationMarkdown(conversation())
    expect(markdown).toContain('# 测试对话')
    expect(markdown).toContain('## 用户')
    expect(markdown).toContain('你好')
    expect(markdown).toContain('- 附件：a.png')
    expect(markdown).toContain('## DeepSeek')
    expect(markdown).toContain('你好，有什么可以帮你？')
  })
})

describe('conversation grouping and formatting helpers', () => {
  it('groups pinned, today, yesterday, week, and older conversations', () => {
    const now = new Date(2026, 11, 27, 15, 0, 0).getTime()
    const day = 86400000
    const items = [
      conversation({ id: 'old', updatedAt: now - day * 20 }),
      conversation({ id: 'week', updatedAt: now - day * 3 }),
      conversation({ id: 'yesterday', updatedAt: now - day }),
      conversation({ id: 'today', updatedAt: now - 1000 }),
      conversation({ id: 'pinned', pinned: true, updatedAt: now - day * 30 })
    ]
    const groups = groupConversations(items, now)
    expect(groups.map((group) => group.label)).toEqual(['置顶', '今天', '昨天', '7 天内', '更早'])
    expect(groups[0].items.map((item) => item.id)).toEqual(['pinned'])
    expect(groups[1].items.map((item) => item.id)).toEqual(['today'])
    expect(groups[2].items.map((item) => item.id)).toEqual(['yesterday'])
    expect(groups[3].items.map((item) => item.id)).toEqual(['week'])
    expect(groups[4].items.map((item) => item.id)).toEqual(['old'])
  })

  it('formats relative times, token counts, bytes, hosts and truncation', () => {
    const now = new Date(2026, 11, 27, 15, 0, 0).getTime()
    expect(formatRelativeTime(now - 20_000, now)).toBe('刚刚')
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5 分钟前')
    expect(formatRelativeTime(new Date(2026, 11, 26, 9, 5).getTime(), now)).toBe('昨天 09:05')
    expect(formatRelativeTime(new Date(2026, 11, 21, 9, 0).getTime(), now)).toBe('6 天前')
    expect(formatRelativeTime(new Date(2026, 11, 20, 9, 0).getTime(), now)).toBe('12月20日')
    expect(formatRelativeTime(new Date(2026, 11, 10, 9, 0).getTime(), now)).toBe('12月10日')
    expect(formatTokens(999)).toBe('999')
    expect(formatTokens(1280)).toBe('1.3k')
    expect(formatTokens(12800)).toBe('13k')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2 KB')
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB')
    expect(hostOf('https://www.example.com/a/b?x=1')).toBe('example.com')
    expect(hostOf('not a url')).toBe('not a url')
    expect(truncate('一二三四五', 3)).toBe('一二三…')
  })
})
