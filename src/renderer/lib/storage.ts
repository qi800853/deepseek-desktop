import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { ChatMessage, Conversation } from '@shared/types'

interface DesktopDB extends DBSchema {
  conversations: {
    key: string
    value: Conversation
  }
}

let dbPromise: Promise<IDBPDatabase<DesktopDB>> | null = null

function getDb(): Promise<IDBPDatabase<DesktopDB>> {
  if (!dbPromise) {
    dbPromise = openDB<DesktopDB>('deepseek-desktop', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('conversations')) {
          db.createObjectStore('conversations', { keyPath: 'id' })
        }
      }
    })
  }
  return dbPromise
}

export async function loadConversations(): Promise<Conversation[]> {
  const db = await getDb()
  return db.getAll('conversations')
}

export async function saveConversation(conversation: Conversation): Promise<void> {
  const db = await getDb()
  await db.put('conversations', conversation)
}

export async function removeConversation(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('conversations', id)
}

export async function clearStoredConversations(): Promise<void> {
  const db = await getDb()
  await db.clear('conversations')
}

export async function replaceStoredConversations(conversations: Conversation[]): Promise<void> {
  const db = await getDb()
  const tx = db.transaction('conversations', 'readwrite')
  await tx.store.clear()
  for (const conversation of conversations) {
    await tx.store.put(conversation)
  }
  await tx.done
}

export interface BackupFile {
  app: 'deepseek-desktop'
  version: 1
  exportedAt: string
  conversations: Conversation[]
}

export function serializeBackup(conversations: Conversation[]): string {
  const backup: BackupFile = {
    app: 'deepseek-desktop',
    version: 1,
    exportedAt: new Date().toISOString(),
    conversations: conversations.filter((conversation) => conversation.messages.length > 0)
  }
  return JSON.stringify(backup, null, 2)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isValidMessage(value: unknown): value is ChatMessage {
  if (!isRecord(value)) return false
  if (typeof value.id !== 'string' || typeof value.createdAt !== 'number') return false
  if (value.role === 'user') {
    return typeof value.content === 'string'
  }
  if (value.role === 'assistant') {
    return Array.isArray(value.blocks) && typeof value.status === 'string'
  }
  return false
}

function isValidConversation(value: unknown): value is Conversation {
  if (!isRecord(value)) return false
  if (
    typeof value.id !== 'string' ||
    typeof value.title !== 'string' ||
    typeof value.createdAt !== 'number' ||
    typeof value.updatedAt !== 'number' ||
    !Array.isArray(value.messages) ||
    !value.messages.every(isValidMessage)
  ) {
    return false
  }
  return value.model === 'deepseek-flash' || value.model === 'deepseek-v4-pro'
}

/** 导入备份：只接受本应用导出的 v1 JSON，任何一条会话无效就整体拒绝。 */
export function parseBackup(text: string): Conversation[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('备份文件不是有效的 JSON。')
  }
  if (!isRecord(parsed) || parsed.app !== 'deepseek-desktop' || parsed.version !== 1) {
    throw new Error('这不是 DeepSeek Desktop 导出的 v1 备份文件。')
  }
  if (!Array.isArray(parsed.conversations) || !parsed.conversations.every(isValidConversation)) {
    throw new Error('备份文件中的会话数据不完整或已损坏。')
  }
  return parsed.conversations.map((conversation) => ({
    ...conversation,
    thinking: conversation.thinking ?? 'high',
    webSearch: conversation.webSearch ?? true,
    messages: conversation.messages.map((message) => ({ ...message }))
  }))
}

export function exportConversationMarkdown(conversation: Conversation): string {
  const lines: string[] = [`# ${conversation.title}`, '']
  for (const message of conversation.messages) {
    if (message.role === 'user') {
      lines.push('## 用户', '', message.content || '（附件）', '')
      for (const attachment of message.attachments ?? []) {
        lines.push(`- 附件：${attachment.name}`)
      }
      if (message.attachments?.length) lines.push('')
    } else {
      lines.push('## DeepSeek', '')
      const text = message.blocks
        .filter((block) => block.type === 'text')
        .map((block) => block.text)
        .join('')
        .trim()
      if (text) lines.push(text, '')
      if (message.error?.message) lines.push(`> 错误：${message.error.message}`, '')
    }
  }
  return lines.join('\n')
}
