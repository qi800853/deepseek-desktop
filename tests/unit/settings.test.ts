import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (value: string) => Buffer.from(`enc:${value}`, 'utf8'),
    decryptString: (value: Buffer) => value.toString('utf8').replace(/^enc:/, '')
  }
}))

import { SettingsStore, maskApiKey } from '../../src/main/settings'

let dir = ''

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ds-settings-'))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe('maskApiKey', () => {
  it('keeps a short prefix/suffix and hides the middle', () => {
    expect(maskApiKey('')).toBe('')
    expect(maskApiKey('sk-123')).toBe('sk••••••')
    expect(maskApiKey('sk-demo-valid-1234567890')).toBe('sk-de••••••••7890')
  })
})

describe('SettingsStore', () => {
  it('returns safe defaults before onboarding', () => {
    const store = new SettingsStore(join(dir, 'settings.json'), '')
    expect(store.getPublic()).toEqual({
      onboarded: false,
      hasApiKey: false,
      apiKeyMasked: '',
      apiKeySource: 'none',
      defaultModel: 'deepseek-flash',
      defaultEffort: 'high',
      defaultWebSearch: true,
      theme: 'system',
      voiceId: 'stella'
    })
  })

  it('applies valid patches and ignores invalid enum values', () => {
    const store = new SettingsStore(join(dir, 'settings.json'), '')
    store.update({ onboarded: true, theme: 'dark', defaultModel: 'deepseek-v4-pro', defaultEffort: 'max', defaultWebSearch: false, voiceId: 'tide' })
    expect(store.getPublic()).toMatchObject({
      onboarded: true,
      theme: 'dark',
      defaultModel: 'deepseek-v4-pro',
      defaultEffort: 'max',
      defaultWebSearch: false,
      voiceId: 'tide'
    })
    store.update({
      theme: 'neon' as never,
      defaultModel: 'gpt-5' as never,
      defaultEffort: 'ultra' as never,
      voiceId: 'robot' as never
    })
    expect(store.getPublic()).toMatchObject({
      theme: 'dark',
      defaultModel: 'deepseek-v4-pro',
      defaultEffort: 'max',
      voiceId: 'tide'
    })
  })

  it('encrypts the API key on disk and decrypts it in a new instance', () => {
    const file = join(dir, 'settings.json')
    const store = new SettingsStore(file, '')
    const secret = 'sk-secret-1234567890'
    const view = store.setApiKey(secret)
    expect(view).toMatchObject({ hasApiKey: true, apiKeySource: 'settings', apiKeyMasked: 'sk-se••••••••7890' })
    const disk = readFileSync(file, 'utf8')
    expect(disk).not.toContain(secret)
    expect(JSON.parse(disk).apiKeyCipher).toBeTruthy()

    const reopened = new SettingsStore(file, '')
    expect(reopened.getApiKey()).toBe(secret)
    expect(reopened.getPublic().apiKeyMasked).toBe(view.apiKeyMasked)
  })

  it('falls back to DEEPSEEK_API_KEY and never writes the env key to disk', () => {
    const file = join(dir, 'settings.json')
    const envSecret = 'sk-env-key-1234567890'
    const store = new SettingsStore(file, envSecret)
    expect(store.getApiKey()).toBe(envSecret)
    expect(store.getPublic()).toMatchObject({ hasApiKey: true, apiKeySource: 'env', apiKeyMasked: 'sk-en••••••••7890' })
    store.update({ theme: 'light' })
    expect(readFileSync(file, 'utf8')).not.toContain(envSecret)

    store.setApiKey('sk-stored-key-1234567890')
    expect(store.getPublic().apiKeySource).toBe('settings')
    expect(store.getApiKey()).toBe('sk-stored-key-1234567890')

    const cleared = store.clearApiKey()
    expect(cleared).toMatchObject({ hasApiKey: true, apiKeySource: 'env', apiKeyMasked: 'sk-en••••••••7890' })
    expect(store.getApiKey()).toBe(envSecret)
    expect(readFileSync(file, 'utf8')).not.toContain('sk-stored-key')
  })

  it('rejects empty keys and tolerates a corrupted settings file', () => {
    const file = join(dir, 'settings.json')
    writeFileSync(file, '{ not valid json', 'utf8')
    const store = new SettingsStore(file, '')
    expect(store.getPublic().theme).toBe('system')
    expect(() => store.setApiKey('   ')).toThrowError('请输入 API Key。')
  })
})
