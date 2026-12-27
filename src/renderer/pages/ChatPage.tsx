import * as React from 'react'
import type { ResolvedTheme } from '@shared/constants'
import type { AppInfo, PublicSettings, SettingsPatch } from '@shared/types'
import { ChatHeader } from '@/components/patterns/chat-header'
import { Composer } from '@/components/patterns/composer'
import { MessageList } from '@/components/patterns/message-list'
import { SettingsDialog, type SettingsTab } from '@/components/patterns/settings-dialog'
import { Sidebar } from '@/components/patterns/sidebar'
import { Toaster } from '@/components/patterns/toaster'
import { WelcomeView } from '@/components/patterns/welcome-view'
import { Spinner } from '@/components/ui'
import { errorMessage } from '@/lib/utils'
import { exportConversationMarkdown } from '@/lib/storage'
import { useAppStore } from '@/stores/appStore'
import { useChatStore } from '@/stores/chatStore'

interface ChatPageProps {
  settings: PublicSettings
  info: AppInfo
  resolvedTheme: ResolvedTheme
}

function safeFilename(title: string): string {
  const cleaned = title.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned.slice(0, 48) || 'deepseek-chat'
}

export function ChatPage({ settings, info, resolvedTheme }: ChatPageProps) {
  const toast = useAppStore((state) => state.toast)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const setApiKey = useAppStore((state) => state.setApiKey)
  const clearApiKey = useAppStore((state) => state.clearApiKey)

  const loaded = useChatStore((state) => state.loaded)
  const conversations = useChatStore((state) => state.conversations)
  const activeId = useChatStore((state) => state.activeId)
  const streams = useChatStore((state) => state.streams)
  const draft = useChatStore((state) => state.draft)
  const editTarget = useChatStore((state) => state.editTarget)
  const init = useChatStore((state) => state.init)
  const newChat = useChatStore((state) => state.newChat)
  const selectConversation = useChatStore((state) => state.selectConversation)
  const deleteConversation = useChatStore((state) => state.deleteConversation)
  const renameConversation = useChatStore((state) => state.renameConversation)
  const togglePin = useChatStore((state) => state.togglePin)
  const updateConfig = useChatStore((state) => state.updateConfig)
  const sendMessage = useChatStore((state) => state.sendMessage)
  const regenerate = useChatStore((state) => state.regenerate)
  const startEdit = useChatStore((state) => state.startEdit)
  const cancelEdit = useChatStore((state) => state.cancelEdit)
  const setDraft = useChatStore((state) => state.setDraft)
  const stopStreaming = useChatStore((state) => state.stopStreaming)
  const exportAll = useChatStore((state) => state.exportAll)
  const importBackup = useChatStore((state) => state.importBackup)
  const clearAll = useChatStore((state) => state.clearAll)

  const [sidebarCollapsed, setSidebarCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('ds.sidebar.collapsed') === '1'
    } catch {
      return false
    }
  })
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [settingsTab, setSettingsTab] = React.useState<SettingsTab>('general')
  const startedRef = React.useRef(false)
  const settingsRef = React.useRef(settings)
  settingsRef.current = settings

  React.useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    void init(settingsRef.current)
  }, [init])

  React.useEffect(() => {
    return window.deepseekDesktop.onChatEvent((envelope) => {
      useChatStore.getState().applyEvent(envelope)
    })
  }, [])

  React.useEffect(() => {
    try {
      localStorage.setItem('ds.sidebar.collapsed', sidebarCollapsed ? '1' : '0')
    } catch {
      // 忽略本地存储不可用
    }
  }, [sidebarCollapsed])

  const openSettings = React.useCallback((tab: SettingsTab = 'general') => {
    setSettingsTab(tab)
    setSettingsOpen(true)
  }, [])

  const activeConversation = conversations.find((conversation) => conversation.id === activeId) ?? null
  const visibleConversations = conversations.filter((conversation) => conversation.messages.length > 0)
  const busy = Object.values(streams).some((target) => target.conversationId === activeId)

  const openExternal = React.useCallback((url: string) => {
    void window.deepseekDesktop.openExternal(url)
  }, [])

  const onQuickTheme = () => {
    const current = settings.theme
    const next = current === 'system' ? (resolvedTheme === 'dark' ? 'light' : 'dark') : current === 'dark' ? 'light' : 'dark'
    void saveSettings({ theme: next })
  }

  const onSaveSettings = async (patch: SettingsPatch) => {
    return saveSettings(patch)
  }

  const handleExportAll = async () => {
    try {
      const result = await window.deepseekDesktop.saveTextFile({
        defaultName: `deepseek-desktop-backup-${new Date().toISOString().slice(0, 10)}.json`,
        content: exportAll(),
        filters: [{ name: 'JSON 备份', extensions: ['json'] }]
      })
      if (result.saved) {
        toast({ tone: 'success', title: '已导出全部对话', description: '备份中不包含 API Key 与设置。' })
      }
    } catch (error) {
      toast({ tone: 'error', title: '导出失败', description: errorMessage(error) })
    }
  }

  const handleExportConversation = async () => {
    if (!activeConversation) return
    try {
      const result = await window.deepseekDesktop.saveTextFile({
        defaultName: `${safeFilename(activeConversation.title)}.md`,
        content: exportConversationMarkdown(activeConversation),
        filters: [{ name: 'Markdown 文档', extensions: ['md'] }]
      })
      if (result.saved) {
        toast({ tone: 'success', title: '已导出为 Markdown' })
      }
    } catch (error) {
      toast({ tone: 'error', title: '导出失败', description: errorMessage(error) })
    }
  }

  const handleDeleteActive = () => {
    if (!activeConversation) return
    void deleteConversation(activeConversation.id, settings).then(() => {
      toast({ tone: 'success', title: '对话已删除' })
    })
  }

  const handleRegenerate = (assistantId: string) => {
    void regenerate(assistantId)
  }

  const handleSend = async (text: string, attachments: Parameters<typeof sendMessage>[1]) => {
    await sendMessage(text, attachments, settings)
  }

  const sendSuggestion = (prompt: string) => {
    if (busy) {
      toast({ tone: 'info', title: '正在生成回答，请稍候' })
      return
    }
    void sendMessage(prompt, [], settings)
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-background text-foreground">
      <Sidebar
        conversations={visibleConversations}
        activeId={activeId}
        collapsed={sidebarCollapsed}
        hasApiKey={settings.hasApiKey}
        apiKeyMasked={settings.apiKeyMasked}
        version={info.version}
        theme={settings.theme}
        resolvedTheme={resolvedTheme}
        onToggleCollapse={() => setSidebarCollapsed((value) => !value)}
        onNewChat={() => void newChat(settings)}
        onSelect={selectConversation}
        onRename={(id, title) => void renameConversation(id, title)}
        onDelete={(id) => void deleteConversation(id, settings)}
        onTogglePin={(id) => void togglePin(id)}
        onOpenSettings={() => openSettings('general')}
        onQuickTheme={onQuickTheme}
        onOpenExternal={openExternal}
      />

      <main className="relative flex min-w-0 flex-1 flex-col">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-36 left-[22%] size-[440px] rounded-full bg-glow-1 opacity-70 blur-[120px]" />
          <div className="absolute right-[6%] top-[30%] size-[320px] rounded-full bg-glow-2 opacity-50 blur-[120px]" />
        </div>

        {!loaded || !activeConversation ? (
          <div className="relative flex flex-1 items-center justify-center text-muted">
            <Spinner className="size-5 text-primary" />
          </div>
        ) : (
          <>
            <ChatHeader
              conversation={activeConversation}
              busy={busy}
              onExport={handleExportConversation}
              onDelete={handleDeleteActive}
            />
            {activeConversation.messages.length === 0 ? (
              <WelcomeView
                hasApiKey={settings.hasApiKey}
                model={activeConversation.model}
                thinking={activeConversation.thinking}
                webSearch={activeConversation.webSearch}
                onSuggestion={sendSuggestion}
                onOpenSettings={() => openSettings('key')}
              />
            ) : (
              <MessageList
                conversation={activeConversation}
                busy={busy}
                voiceId={settings.voiceId}
                onRegenerate={handleRegenerate}
                onEdit={startEdit}
                onOpenSettings={() => openSettings('key')}
                onOpenExternal={openExternal}
              />
            )}
            <Composer
              key={activeConversation.id}
              conversationId={activeConversation.id}
              model={activeConversation.model}
              thinking={activeConversation.thinking}
              webSearch={activeConversation.webSearch}
              onConfigChange={(patch) => void updateConfig(activeConversation.id, patch)}
              draft={draft}
              onDraftChange={setDraft}
              editing={Boolean(editTarget && editTarget.conversationId === activeConversation.id)}
              onCancelEdit={cancelEdit}
              busy={busy}
              hasApiKey={settings.hasApiKey}
              onSend={handleSend}
              onStop={() => void stopStreaming()}
              onOpenSettings={() => openSettings('key')}
            />
          </>
        )}
      </main>

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        initialTab={settingsTab}
        settings={settings}
        info={info}
        onSave={onSaveSettings}
        onSetApiKey={setApiKey}
        onClearApiKey={clearApiKey}
        onExport={handleExportAll}
        onImport={async (text) => {
          await importBackup(text, settings)
        }}
        onClearChats={async () => {
          await clearAll(settings)
        }}
        onOpenExternal={openExternal}
        onToast={toast}
      />
      <Toaster />
    </div>
  )
}
