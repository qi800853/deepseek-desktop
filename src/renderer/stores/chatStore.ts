import { create } from 'zustand'
import {
  applyStreamEvent,
  buildConversationTitle,
  buildRequestMessages,
  finishAssistant,
  formatLatestReminder
} from '@shared/chat'
import { newId } from '@shared/id'
import type {
  AssistantMessage,
  Attachment,
  ChatEventEnvelope,
  ChatMessage,
  Conversation,
  PublicSettings,
  StartChatPayload,
  UserMessage
} from '@shared/types'
import { toStoredAttachment } from '@/lib/attachments'
import {
  clearStoredConversations,
  loadConversations,
  parseBackup,
  removeConversation,
  replaceStoredConversations,
  saveConversation,
  serializeBackup
} from '@/lib/storage'
import { asChatError, errorMessage, platformLabel } from '@/lib/utils'

interface StreamTarget {
  conversationId: string
  messageId: string
}

interface EditTarget {
  conversationId: string
  messageId: string
}

type ConfigPatch = Partial<Pick<Conversation, 'model' | 'thinking' | 'webSearch'>>

interface ChatState {
  loaded: boolean
  loadError: string | null
  conversations: Conversation[]
  activeId: string | null
  streams: Record<string, StreamTarget>
  draft: string
  editTarget: EditTarget | null
  init: (settings: PublicSettings) => Promise<void>
  newChat: (settings: PublicSettings) => Promise<void>
  selectConversation: (id: string) => void
  deleteConversation: (id: string, settings: PublicSettings) => Promise<void>
  renameConversation: (id: string, title: string) => Promise<void>
  togglePin: (id: string) => Promise<void>
  updateConfig: (id: string, patch: ConfigPatch) => Promise<void>
  sendMessage: (text: string, attachments: Attachment[], settings: PublicSettings) => Promise<void>
  regenerate: (assistantId: string) => Promise<void>
  startEdit: (messageId: string) => void
  cancelEdit: () => void
  setDraft: (text: string) => void
  stopStreaming: () => Promise<void>
  applyEvent: (envelope: ChatEventEnvelope) => void
  exportAll: () => string
  importBackup: (text: string, settings: PublicSettings) => Promise<void>
  clearAll: (settings: PublicSettings) => Promise<void>
}

const persistTimers = new Map<string, ReturnType<typeof setTimeout>>()
const blockIndexMaps = new Map<string, Map<number, number>>()

function makeEmptyConversation(settings: PublicSettings): Conversation {
  const now = Date.now()
  return {
    id: newId('conv'),
    title: '新对话',
    createdAt: now,
    updatedAt: now,
    model: settings.defaultModel,
    thinking: settings.defaultEffort,
    webSearch: settings.defaultWebSearch,
    messages: []
  }
}

function upsertConversation(list: Conversation[], conversation: Conversation): Conversation[] {
  const index = list.findIndex((item) => item.id === conversation.id)
  if (index === -1) {
    return [conversation, ...list]
  }
  const next = [...list]
  next[index] = conversation
  return next
}

function clearPersistTimer(id: string): void {
  const timer = persistTimers.get(id)
  if (timer) {
    clearTimeout(timer)
    persistTimers.delete(id)
  }
}

function schedulePersist(id: string): void {
  clearPersistTimer(id)
  persistTimers.set(
    id,
    setTimeout(() => {
      persistTimers.delete(id)
      const conversation = useChatStore.getState().conversations.find((item) => item.id === id)
      if (conversation) {
        void saveConversation(conversation).catch(() => undefined)
      }
    }, 400)
  )
}

async function persistNow(conversation: Conversation): Promise<void> {
  clearPersistTimer(conversation.id)
  try {
    await saveConversation(conversation)
  } catch {
    // 持久化失败不阻断当前对话
  }
}

function healConversation(conversation: Conversation): { conversation: Conversation; changed: boolean } {
  let changed = false
  const messages = conversation.messages.map((message) => {
    if (message.role === 'assistant' && message.status === 'streaming') {
      changed = true
      return finishAssistant(message, 'error', {
        code: 'interrupted',
        message: '上次生成被中断，可点击重新生成。'
      })
    }
    return message
  })
  return { conversation: changed ? { ...conversation, messages, updatedAt: Date.now() } : conversation, changed }
}

function reminderNow(): string {
  return formatLatestReminder(new Date(), platformLabel())
}

export const useChatStore = create<ChatState>((set, get) => {
  const startStream = async (
    conversation: Conversation,
    assistantId: string,
    apiMessages: StartChatPayload['messages'],
    requestTitle: boolean
  ): Promise<void> => {
    const streamId = newId('stream')
    set((state) => ({
      streams: { ...state.streams, [streamId]: { conversationId: conversation.id, messageId: assistantId } }
    }))
    const payload: StartChatPayload = {
      streamId,
      model: conversation.model,
      thinking: conversation.thinking,
      webSearch: conversation.webSearch,
      title: requestTitle,
      messages: apiMessages
    }
    let result: Awaited<ReturnType<typeof window.deepseekDesktop.startChat>>
    try {
      result = await window.deepseekDesktop.startChat(payload)
    } catch (error) {
      result = { ok: false, error: asChatError(error) }
    }
    if (!result.ok) {
      const state = get()
      const target = state.streams[streamId]
      if (!target) {
        return
      }
      const current = state.conversations.find((item) => item.id === target.conversationId)
      if (current) {
        const updated: Conversation = {
          ...current,
          updatedAt: Date.now(),
          messages: current.messages.map((message) =>
            message.id === target.messageId && message.role === 'assistant'
              ? finishAssistant(message, 'error', result.error)
              : message
          )
        }
        const { [streamId]: _removed, ...restStreams } = state.streams
        set({ conversations: upsertConversation(state.conversations, updated), streams: restStreams })
        void persistNow(updated)
      } else {
        const { [streamId]: _removed, ...restStreams } = state.streams
        set({ streams: restStreams })
      }
      blockIndexMaps.delete(streamId)
    }
  }

  return {
    loaded: false,
    loadError: null,
    conversations: [],
    activeId: null,
    streams: {},
    draft: '',
    editTarget: null,

    init: async (settings) => {
      try {
        const stored = await loadConversations()
        const nonEmpty: Conversation[] = []
        for (const raw of stored) {
          if (raw.messages.length === 0) {
            await removeConversation(raw.id).catch(() => undefined)
            continue
          }
          const healed = healConversation(raw)
          if (healed.changed) {
            await saveConversation(healed.conversation).catch(() => undefined)
          }
          nonEmpty.push(healed.conversation)
        }
        nonEmpty.sort((a, b) => b.updatedAt - a.updatedAt)
        if (nonEmpty.length === 0) {
          const empty = makeEmptyConversation(settings)
          await saveConversation(empty).catch(() => undefined)
          set({ loaded: true, loadError: null, conversations: [empty], activeId: empty.id })
          return
        }
        set({ loaded: true, loadError: null, conversations: nonEmpty, activeId: nonEmpty[0].id })
      } catch (error) {
        const empty = makeEmptyConversation(settings)
        set({ loaded: true, loadError: errorMessage(error), conversations: [empty], activeId: empty.id })
      }
    },

    newChat: async (settings) => {
      const state = get()
      const active = state.conversations.find((item) => item.id === state.activeId)
      if (active && active.messages.length === 0) {
        set({ draft: '', editTarget: null })
        return
      }
      for (const conversation of state.conversations) {
        if (conversation.messages.length === 0) {
          void removeConversation(conversation.id).catch(() => undefined)
        }
      }
      const fresh = makeEmptyConversation(settings)
      const remaining = state.conversations.filter((item) => item.messages.length > 0)
      set({
        conversations: [fresh, ...remaining],
        activeId: fresh.id,
        draft: '',
        editTarget: null
      })
      await persistNow(fresh)
    },

    selectConversation: (id) => {
      const state = get()
      if (state.activeId === id) {
        set({ draft: '', editTarget: null })
        return
      }
      const empties = state.conversations.filter((item) => item.messages.length === 0 && item.id !== id)
      for (const empty of empties) {
        void removeConversation(empty.id).catch(() => undefined)
      }
      set({
        conversations: state.conversations.filter((item) => !empties.some((empty) => empty.id === item.id)),
        activeId: id,
        draft: '',
        editTarget: null
      })
    },

    deleteConversation: async (id, settings) => {
      const state = get()
      const targets = Object.entries(state.streams).filter(([, target]) => target.conversationId === id)
      for (const [streamId] of targets) {
        await window.deepseekDesktop.abortChat(streamId).catch(() => undefined)
        blockIndexMaps.delete(streamId)
      }
      const remaining = state.conversations.filter((item) => item.id !== id)
      const streamEntries = Object.entries(state.streams).filter(([, target]) => target.conversationId !== id)
      void removeConversation(id).catch(() => undefined)
      if (state.activeId !== id) {
        set({
          conversations: remaining,
          streams: Object.fromEntries(streamEntries),
          editTarget: state.editTarget?.conversationId === id ? null : state.editTarget
        })
        return
      }
      const nextActive = remaining.find((item) => item.messages.length > 0)
      if (nextActive) {
        set({
          conversations: remaining,
          streams: Object.fromEntries(streamEntries),
          activeId: nextActive.id,
          draft: '',
          editTarget: null
        })
        return
      }
      for (const conversation of remaining) {
        void removeConversation(conversation.id).catch(() => undefined)
      }
      const fresh = makeEmptyConversation(settings)
      set({
        conversations: [fresh],
        streams: Object.fromEntries(streamEntries),
        activeId: fresh.id,
        draft: '',
        editTarget: null
      })
      await persistNow(fresh)
    },

    renameConversation: async (id, title) => {
      const trimmed = title.trim()
      if (!trimmed) return
      const state = get()
      const current = state.conversations.find((item) => item.id === id)
      if (!current) return
      const updated: Conversation = { ...current, title: trimmed, titleLocked: true, updatedAt: current.updatedAt }
      set({ conversations: upsertConversation(state.conversations, updated) })
      await persistNow(updated)
    },

    togglePin: async (id) => {
      const state = get()
      const current = state.conversations.find((item) => item.id === id)
      if (!current) return
      const updated: Conversation = { ...current, pinned: !current.pinned }
      set({ conversations: upsertConversation(state.conversations, updated) })
      await persistNow(updated)
    },

    updateConfig: async (id, patch) => {
      const state = get()
      const current = state.conversations.find((item) => item.id === id)
      if (!current) return
      const updated: Conversation = { ...current, ...patch }
      set({ conversations: upsertConversation(state.conversations, updated) })
      await persistNow(updated)
    },

    sendMessage: async (text, attachments, settings) => {
      const state = get()
      let active = state.conversations.find((item) => item.id === state.activeId)
      if (!active) {
        active = makeEmptyConversation(settings)
      }
      const now = Date.now()
      let baseMessages: ChatMessage[] = active.messages
      if (state.editTarget && state.editTarget.conversationId === active.id) {
        const index = baseMessages.findIndex((message) => message.id === state.editTarget?.messageId)
        if (index >= 0) {
          baseMessages = baseMessages.slice(0, index)
        }
      }
      const content = text.trim()
      const ready = attachments
        .filter((attachment) => attachment.status === 'ready' && attachment.fileId)
        .map(toStoredAttachment)
      if (!content && ready.length === 0) {
        return
      }
      const userMessage: UserMessage = {
        id: newId('msg'),
        role: 'user',
        content,
        ...(ready.length > 0 ? { attachments: ready } : {}),
        createdAt: now
      }
      const assistant: AssistantMessage = {
        id: newId('msg'),
        role: 'assistant',
        blocks: [],
        status: 'streaming',
        createdAt: now,
        model: active.model,
        thinking: active.thinking,
        webSearch: active.webSearch
      }
      const hasCompletedTurn = baseMessages.some(
        (message) => message.role === 'assistant' && (message.status === 'done' || message.status === 'aborted')
      )
      const requestTitle = !hasCompletedTurn && !active.titleLocked
      const isFirstTurn = active.messages.length === 0 || baseMessages.length === 0
      const title =
        isFirstTurn && !active.titleLocked ? buildConversationTitle(content || ready[0]?.name || '文件问答') : active.title
      const updated: Conversation = {
        ...active,
        title,
        messages: [...baseMessages, userMessage, assistant],
        updatedAt: now
      }
      const apiMessages = buildRequestMessages([...baseMessages, userMessage], reminderNow())
      set({
        conversations: upsertConversation(state.conversations, updated),
        activeId: updated.id,
        draft: '',
        editTarget: null
      })
      await persistNow(updated)
      await startStream(updated, assistant.id, apiMessages, requestTitle)
    },

    regenerate: async (assistantId) => {
      const state = get()
      const active = state.conversations.find((item) => item.id === state.activeId)
      if (!active) return
      const index = active.messages.findIndex((message) => message.id === assistantId && message.role === 'assistant')
      if (index < 1) return
      const previous = active.messages[index - 1]
      if (!previous || previous.role !== 'user') return
      const now = Date.now()
      const placeholder: AssistantMessage = {
        id: newId('msg'),
        role: 'assistant',
        blocks: [],
        status: 'streaming',
        createdAt: now,
        model: active.model,
        thinking: active.thinking,
        webSearch: active.webSearch
      }
      const before = active.messages.slice(0, index)
      const updated: Conversation = { ...active, messages: [...before, placeholder], updatedAt: now }
      const apiMessages = buildRequestMessages(before, reminderNow())
      set({
        conversations: upsertConversation(state.conversations, updated),
        editTarget: null,
        draft: ''
      })
      await persistNow(updated)
      await startStream(updated, placeholder.id, apiMessages, false)
    },

    startEdit: (messageId) => {
      const state = get()
      const active = state.conversations.find((item) => item.id === state.activeId)
      if (!active) return
      const message = active.messages.find((item) => item.id === messageId)
      if (!message || message.role !== 'user') return
      set({
        editTarget: { conversationId: active.id, messageId },
        draft: message.content
      })
    },

    cancelEdit: () => set({ draft: '', editTarget: null }),

    setDraft: (text) => set({ draft: text }),

    stopStreaming: async () => {
      const state = get()
      const active = state.activeId
      const entries = Object.entries(state.streams).filter(([, target]) => target.conversationId === active)
      if (entries.length === 0) return
      let conversations = state.conversations
      const nextStreams = { ...state.streams }
      const now = Date.now()
      for (const [streamId, target] of entries) {
        await window.deepseekDesktop.abortChat(streamId).catch(() => undefined)
        blockIndexMaps.delete(streamId)
        delete nextStreams[streamId]
        conversations = conversations.map((conversation) => {
          if (conversation.id !== target.conversationId) return conversation
          const messages = conversation.messages.map((message) =>
            message.id === target.messageId && message.role === 'assistant' && message.status === 'streaming'
              ? finishAssistant(message, 'aborted', undefined, now)
              : message
          )
          return { ...conversation, messages, updatedAt: now }
        })
      }
      set({ conversations, streams: nextStreams })
      const updated = conversations.find((conversation) => conversation.id === active)
      if (updated) {
        await persistNow(updated)
      }
    },

    applyEvent: (envelope) => {
      const state = get()
      const target = state.streams[envelope.streamId]
      if (!target) return
      const conversation = state.conversations.find((item) => item.id === target.conversationId)
      if (!conversation) {
        const { [envelope.streamId]: _removed, ...rest } = state.streams
        set({ streams: rest })
        return
      }
      const index = conversation.messages.findIndex((message) => message.id === target.messageId)
      const message = index >= 0 ? conversation.messages[index] : undefined
      if (!message || message.role !== 'assistant') {
        const { [envelope.streamId]: _removed, ...rest } = state.streams
        blockIndexMaps.delete(envelope.streamId)
        set({ streams: rest })
        return
      }
      const event = envelope.event
      const now = Date.now()
      let nextAssistant: AssistantMessage
      let title = conversation.title
      let finished = false

      if (event.type === 'error') {
        nextAssistant = finishAssistant(message, 'error', event.error, now)
        finished = true
      } else {
        let indexes = blockIndexMaps.get(envelope.streamId)
        if (!indexes) {
          indexes = new Map<number, number>()
          blockIndexMaps.set(envelope.streamId, indexes)
        }
        nextAssistant = applyStreamEvent(message, event, now, indexes)
        if (event.type === 'message_delta' && event.delta.title && !conversation.titleLocked) {
          title = event.delta.title.trim() || title
        }
        if (event.type === 'message_stop') {
          nextAssistant = finishAssistant(nextAssistant, 'done', undefined, now)
          finished = true
        }
      }

      const messages = [...conversation.messages]
      messages[index] = nextAssistant
      const updated: Conversation = {
        ...conversation,
        title,
        messages,
        updatedAt: finished ? now : conversation.updatedAt
      }
      let streams = state.streams
      if (finished) {
        const { [envelope.streamId]: _removed, ...rest } = state.streams
        streams = rest
        blockIndexMaps.delete(envelope.streamId)
      }
      set({
        conversations: upsertConversation(state.conversations, updated),
        streams
      })
      if (finished) {
        void persistNow(updated)
      } else {
        schedulePersist(updated.id)
      }
    },

    exportAll: () => serializeBackup(get().conversations),

    importBackup: async (text, settings) => {
      const imported = parseBackup(text)
      const state = get()
      for (const streamId of Object.keys(state.streams)) {
        await window.deepseekDesktop.abortChat(streamId).catch(() => undefined)
        blockIndexMaps.delete(streamId)
      }
      const cleaned: Conversation[] = []
      for (const raw of imported) {
        if (raw.messages.length === 0) continue
        const healed = healConversation(raw)
        const merged: Conversation = {
          ...healed.conversation,
          thinking: healed.conversation.thinking ?? settings.defaultEffort,
          webSearch: typeof healed.conversation.webSearch === 'boolean' ? healed.conversation.webSearch : settings.defaultWebSearch
        }
        cleaned.push(merged)
      }
      let next = cleaned
      if (next.length === 0) {
        next = [makeEmptyConversation(settings)]
      }
      await replaceStoredConversations(next)
      set({
        conversations: next,
        activeId: next[0].id,
        streams: {},
        draft: '',
        editTarget: null
      })
    },

    clearAll: async (settings) => {
      const state = get()
      for (const streamId of Object.keys(state.streams)) {
        await window.deepseekDesktop.abortChat(streamId).catch(() => undefined)
        blockIndexMaps.delete(streamId)
      }
      for (const conversation of state.conversations) {
        clearPersistTimer(conversation.id)
      }
      await clearStoredConversations()
      const fresh = makeEmptyConversation(settings)
      set({
        conversations: [fresh],
        activeId: fresh.id,
        streams: {},
        draft: '',
        editTarget: null
      })
      await persistNow(fresh)
    }
  }
})
