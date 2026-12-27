import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { safeStorage } from 'electron'
import { MODELS, THEME_OPTIONS, THINKING_OPTIONS, VOICES } from '../shared/constants'
import type { ChatModel, ThemePreference, ThinkingEffort, VoiceId } from '../shared/constants'
import type { PublicSettings, SettingsPatch } from '../shared/types'
import { ApiRequestError } from './api'

interface StoredSettings {
  onboarded: boolean
  apiKeyCipher?: string
  defaultModel: ChatModel
  defaultEffort: ThinkingEffort
  defaultWebSearch: boolean
  theme: ThemePreference
  voiceId: VoiceId
}

const DEFAULTS: StoredSettings = {
  onboarded: false,
  defaultModel: 'deepseek-flash',
  defaultEffort: 'high',
  defaultWebSearch: true,
  theme: 'system',
  voiceId: 'stella'
}

export function maskApiKey(key: string): string {
  if (!key) {
    return ''
  }
  if (key.length <= 10) {
    return `${key.slice(0, 2)}••••••`
  }
  return `${key.slice(0, 5)}••••••••${key.slice(-4)}`
}

function isModel(value: unknown): value is ChatModel {
  return MODELS.some((model) => model.id === value)
}

function isEffort(value: unknown): value is ThinkingEffort {
  return THINKING_OPTIONS.some((option) => option.value === value)
}

function isTheme(value: unknown): value is ThemePreference {
  return THEME_OPTIONS.some((option) => option.value === value)
}

function isVoice(value: unknown): value is VoiceId {
  return VOICES.some((voice) => voice.id === value)
}

function sanitize(raw: Partial<StoredSettings> | null | undefined): StoredSettings {
  const data = raw ?? {}
  return {
    onboarded: typeof data.onboarded === 'boolean' ? data.onboarded : DEFAULTS.onboarded,
    apiKeyCipher: typeof data.apiKeyCipher === 'string' && data.apiKeyCipher ? data.apiKeyCipher : undefined,
    defaultModel: isModel(data.defaultModel) ? data.defaultModel : DEFAULTS.defaultModel,
    defaultEffort: isEffort(data.defaultEffort) ? data.defaultEffort : DEFAULTS.defaultEffort,
    defaultWebSearch: typeof data.defaultWebSearch === 'boolean' ? data.defaultWebSearch : DEFAULTS.defaultWebSearch,
    theme: isTheme(data.theme) ? data.theme : DEFAULTS.theme,
    voiceId: isVoice(data.voiceId) ? data.voiceId : DEFAULTS.voiceId
  }
}

export class SettingsStore {
  private data: StoredSettings
  private readonly envKey: string

  constructor(
    private readonly filePath: string,
    envKey = process.env.DEEPSEEK_API_KEY?.trim() ?? ''
  ) {
    this.envKey = envKey
    this.data = this.read()
  }

  private read(): StoredSettings {
    if (!existsSync(this.filePath)) {
      return { ...DEFAULTS }
    }
    try {
      return sanitize(JSON.parse(readFileSync(this.filePath, 'utf8')) as Partial<StoredSettings>)
    } catch {
      return { ...DEFAULTS }
    }
  }

  private write(): void {
    mkdirSync(dirname(this.filePath), { recursive: true })
    const { apiKeyCipher, ...rest } = this.data
    const payload = apiKeyCipher ? { ...rest, apiKeyCipher } : rest
    writeFileSync(this.filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  }

  getApiKey(): string | null {
    if (this.data.apiKeyCipher) {
      try {
        if (!safeStorage.isEncryptionAvailable()) {
          return this.envKey || null
        }
        const decrypted = safeStorage.decryptString(Buffer.from(this.data.apiKeyCipher, 'base64'))
        if (decrypted) {
          return decrypted
        }
      } catch {
        // 解密失败时退回环境变量
      }
    }
    return this.envKey || null
  }

  getPublic(): PublicSettings {
    const key = this.getApiKey()
    const source = this.data.apiKeyCipher && key && key !== this.envKey ? 'settings' : key ? 'env' : 'none'
    return {
      onboarded: this.data.onboarded,
      hasApiKey: Boolean(key),
      apiKeyMasked: key ? maskApiKey(key) : '',
      apiKeySource: source,
      defaultModel: this.data.defaultModel,
      defaultEffort: this.data.defaultEffort,
      defaultWebSearch: this.data.defaultWebSearch,
      theme: this.data.theme,
      voiceId: this.data.voiceId
    }
  }

  update(patch: SettingsPatch): PublicSettings {
    if (typeof patch.onboarded === 'boolean') this.data.onboarded = patch.onboarded
    if (isModel(patch.defaultModel)) this.data.defaultModel = patch.defaultModel
    if (isEffort(patch.defaultEffort)) this.data.defaultEffort = patch.defaultEffort
    if (typeof patch.defaultWebSearch === 'boolean') this.data.defaultWebSearch = patch.defaultWebSearch
    if (isTheme(patch.theme)) this.data.theme = patch.theme
    if (isVoice(patch.voiceId)) this.data.voiceId = patch.voiceId
    this.write()
    return this.getPublic()
  }

  setApiKey(apiKey: string): PublicSettings {
    const trimmed = apiKey.trim()
    if (!trimmed) {
      throw new ApiRequestError('invalid_key', '请输入 API Key。')
    }
    if (!safeStorage.isEncryptionAvailable()) {
      throw new ApiRequestError('unknown', '系统加密暂不可用，无法安全保存 API Key；可改用环境变量 DEEPSEEK_API_KEY。')
    }
    this.data.apiKeyCipher = safeStorage.encryptString(trimmed).toString('base64')
    this.write()
    return this.getPublic()
  }

  clearApiKey(): PublicSettings {
    delete this.data.apiKeyCipher
    this.write()
    return this.getPublic()
  }
}
