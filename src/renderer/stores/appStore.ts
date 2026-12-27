import { create } from 'zustand'
import { newId } from '@shared/id'
import type { AppInfo, IpcResult, PublicSettings, SettingsPatch } from '@shared/types'
import { errorMessage } from '@/lib/utils'

export type ToastTone = 'info' | 'success' | 'error'

export interface ToastItem {
  id: string
  tone: ToastTone
  title: string
  description?: string
}

interface AppState {
  ready: boolean
  fatal: string | null
  settings: PublicSettings | null
  info: AppInfo | null
  toasts: ToastItem[]
  init: () => Promise<void>
  saveSettings: (patch: SettingsPatch) => Promise<PublicSettings | null>
  setApiKey: (apiKey: string) => Promise<IpcResult<PublicSettings>>
  clearApiKey: () => Promise<void>
  completeOnboarding: (patch: SettingsPatch) => Promise<boolean>
  toast: (input: { tone?: ToastTone; title: string; description?: string }) => void
  dismissToast: (id: string) => void
}

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  fatal: null,
  settings: null,
  info: null,
  toasts: [],

  init: async () => {
    try {
      const [settings, info] = await Promise.all([
        window.deepseekDesktop.getSettings(),
        window.deepseekDesktop.getAppInfo()
      ])
      set({ settings, info, ready: true, fatal: null })
    } catch (error) {
      set({ ready: true, fatal: errorMessage(error) })
    }
  },

  toast: (input) => {
    const id = newId('toast')
    const item: ToastItem = {
      id,
      tone: input.tone ?? 'info',
      title: input.title,
      description: input.description
    }
    set((state) => ({ toasts: [...state.toasts.slice(-3), item] }))
    window.setTimeout(() => {
      get().dismissToast(id)
    }, input.tone === 'error' ? 6000 : 4200)
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
  },

  saveSettings: async (patch) => {
    try {
      const settings = await window.deepseekDesktop.saveSettings(patch)
      set({ settings })
      return settings
    } catch (error) {
      get().toast({ tone: 'error', title: '保存设置失败', description: errorMessage(error) })
      return null
    }
  },

  setApiKey: async (apiKey) => {
    try {
      const result = await window.deepseekDesktop.setApiKey(apiKey)
      if (result.ok) {
        set({ settings: result.value })
      }
      return result
    } catch (error) {
      return { ok: false, error: { code: 'unknown', message: errorMessage(error) } }
    }
  },

  clearApiKey: async () => {
    try {
      const settings = await window.deepseekDesktop.clearApiKey()
      set({ settings })
    } catch (error) {
      get().toast({ tone: 'error', title: '移除 API Key 失败', description: errorMessage(error) })
    }
  },

  completeOnboarding: async (patch) => {
    const saved = await get().saveSettings({ ...patch, onboarded: true })
    return saved !== null
  }
}))
