import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, session, shell, type WebContents } from 'electron'
import { REPO_URL, type ResolvedTheme } from '../shared/constants'
import { IPC } from '../shared/ipc'
import { newId } from '../shared/id'
import type {
  AppInfo,
  ChatEventEnvelope,
  ChatError,
  IpcResult,
  SaveTextRequest,
  SaveTextResult,
  SettingsPatch,
  StartChatPayload,
  StreamEvent,
  TtsRequest,
  UploadRequest
} from '../shared/types'
import { DeepSeekClient, toChatError } from './api'
import { SettingsStore } from './settings'

if (process.env.DEEPSEEK_USER_DATA) {
  app.setPath('userData', process.env.DEEPSEEK_USER_DATA)
}

app.setName('DeepSeek Desktop')
if (process.platform === 'win32') {
  app.setAppUserModelId('com.qinghuan.deepseekdesktop')
}

const rawBaseUrl = (process.env.DEEPSEEK_BASE_URL ?? '').trim()
const apiOrigin = /^https?:\/\//i.test(rawBaseUrl) ? rawBaseUrl.replace(/\/+$/, '') : 'https://api.deepseek.com'
const isCustomBaseUrl = apiOrigin !== 'https://api.deepseek.com'
const client = new DeepSeekClient(apiOrigin)

const CHROME = {
  dark: { background: '#060B18', symbol: '#E8F0FF' },
  light: { background: '#F5F8FE', symbol: '#13203A' }
} as const

let mainWindow: BrowserWindow | null = null
let settings: SettingsStore
const activeStreams = new Map<string, { controller: AbortController; sender: WebContents }>()

function appInfo(): AppInfo {
  return {
    version: app.getVersion(),
    platform: process.platform,
    apiOrigin,
    isCustomBaseUrl,
    repoUrl: REPO_URL
  }
}

function errorResult(error: unknown): IpcResult<never> {
  return { ok: false, error: toChatError(error) }
}

function sendToRenderer(sender: WebContents, envelope: ChatEventEnvelope): void {
  if (sender.isDestroyed()) {
    return
  }
  try {
    sender.send(IPC.chatEvent, envelope)
  } catch {
    // 窗口销毁过程中发送失败可忽略
  }
}

async function runStream(streamId: string, apiKey: string, payload: StartChatPayload): Promise<void> {
  const entry = activeStreams.get(streamId)
  if (!entry) {
    return
  }
  const { controller, sender } = entry
  let completed = false
  try {
    for await (const event of client.streamMessage(apiKey, payload, controller.signal)) {
      if (sender.isDestroyed() || controller.signal.aborted) {
        break
      }
      sendToRenderer(sender, { streamId, event })
      if (event.type === 'message_stop') {
        completed = true
        break
      }
    }
    if (!completed && !controller.signal.aborted && !sender.isDestroyed()) {
      // 正常结束由 message_stop 通知；循环提前退出说明没有收到终止事件
      sendToRenderer(sender, {
        streamId,
        event: { type: 'error', error: { code: 'interrupted', message: '连接中断，请重试。' } }
      })
    }
  } catch (error) {
    const chatError: ChatError = toChatError(error)
    if (!controller.signal.aborted && chatError.code !== 'aborted' && !sender.isDestroyed()) {
      const event: StreamEvent = { type: 'error', error: chatError }
      sendToRenderer(sender, { streamId, event })
    }
  } finally {
    activeStreams.delete(streamId)
  }
}

function applyWindowTheme(theme: ResolvedTheme): void {
  const palette = CHROME[theme]
  if (!mainWindow || mainWindow.isDestroyed()) {
    return
  }
  mainWindow.setBackgroundColor(palette.background)
  if (process.platform === 'win32') {
    try {
      mainWindow.setTitleBarOverlay({ color: palette.background, symbolColor: palette.symbol, height: 40 })
    } catch {
      // 某些窗口状态不支持覆盖层更新
    }
  }
}

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

async function openExternalSafely(url: string): Promise<void> {
  if (isSafeExternalUrl(url)) {
    await shell.openExternal(url)
  }
}

function registerIpc(): void {
  ipcMain.handle(IPC.appInfo, () => appInfo())
  ipcMain.handle(IPC.settingsGet, () => settings.getPublic())

  ipcMain.handle(IPC.settingsSave, (_event, patch: SettingsPatch) => {
    const next = settings.update(patch ?? {})
    if (patch?.theme) {
      nativeTheme.themeSource = patch.theme
    }
    return next
  })

  ipcMain.handle(IPC.settingsSetApiKey, async (_event, apiKey: unknown): Promise<IpcResult<ReturnType<SettingsStore['getPublic']>>> => {
    try {
      if (typeof apiKey !== 'string' || !apiKey.trim()) {
        return { ok: false, error: { code: 'invalid_key', message: '请输入 API Key。' } }
      }
      await client.verifyKey(apiKey.trim(), AbortSignal.timeout(20_000))
      return { ok: true, value: settings.setApiKey(apiKey) }
    } catch (error) {
      return errorResult(error)
    }
  })

  ipcMain.handle(IPC.settingsClearApiKey, () => settings.clearApiKey())

  ipcMain.handle(IPC.chatStart, async (event, payload: StartChatPayload): Promise<IpcResult<{ streamId: string }>> => {
    const apiKey = settings.getApiKey()
    if (!apiKey) {
      return { ok: false, error: { code: 'invalid_key', message: '请先配置 API Key。' } }
    }
    if (!payload || !Array.isArray(payload.messages)) {
      return { ok: false, error: { code: 'bad_request', message: '请求内容无效。' } }
    }
    const streamId = typeof payload.streamId === 'string' && payload.streamId ? payload.streamId : newId('stream')
    const controller = new AbortController()
    activeStreams.set(streamId, { controller, sender: event.sender })
    void runStream(streamId, apiKey, payload)
    return { ok: true, value: { streamId } }
  })

  ipcMain.handle(IPC.chatAbort, (_event, streamId: unknown) => {
    if (typeof streamId === 'string') {
      activeStreams.get(streamId)?.controller.abort()
    }
  })

  ipcMain.handle(IPC.filesUpload, async (_event, request: UploadRequest): Promise<IpcResult<{ fileId: string }>> => {
    try {
      const apiKey = settings.getApiKey()
      if (!apiKey) {
        return { ok: false, error: { code: 'invalid_key', message: '请先配置 API Key 再上传文件。' } }
      }
      if (!request?.data || request.data.byteLength === 0) {
        return { ok: false, error: { code: 'bad_request', message: '文件内容为空。' } }
      }
      if (request.data.byteLength > 100 * 1024 * 1024) {
        return { ok: false, error: { code: 'bad_request', message: '文件超过 100 MB 上限。' } }
      }
      return { ok: true, value: await client.uploadFile(apiKey, request) }
    } catch (error) {
      return errorResult(error)
    }
  })

  ipcMain.handle(IPC.filesSaveText, async (_event, request: SaveTextRequest): Promise<SaveTextResult> => {
    if (!request || typeof request.content !== 'string' || typeof request.defaultName !== 'string') {
      return { saved: false }
    }
    if (request.content.length > 50 * 1024 * 1024) {
      throw new Error('导出内容超过 50 MB 上限。')
    }
    const safeName = basename(request.defaultName).replace(/[\\/:*?"<>|]/g, '_') || 'export.txt'
    const testDir = process.env.DEEPSEEK_E2E_SAVE_DIR
    let filePath: string | undefined
    if (testDir) {
      mkdirSync(testDir, { recursive: true })
      filePath = join(testDir, safeName)
    } else {
      const options = {
        defaultPath: join(app.getPath('documents'), safeName),
        filters: request.filters
      }
      const result = mainWindow
        ? await dialog.showSaveDialog(mainWindow, options)
        : await dialog.showSaveDialog(options)
      if (result.canceled || !result.filePath) {
        return { saved: false }
      }
      filePath = result.filePath
    }
    writeFileSync(filePath, request.content, 'utf8')
    return { saved: true, path: filePath }
  })

  ipcMain.handle(IPC.speechTts, async (_event, request: TtsRequest): Promise<IpcResult<{ audio: Uint8Array; mimeType: string }>> => {
    try {
      const apiKey = settings.getApiKey()
      if (!apiKey) {
        return { ok: false, error: { code: 'invalid_key', message: '请先配置 API Key。' } }
      }
      if (!request?.text?.trim()) {
        return { ok: false, error: { code: 'bad_request', message: '没有可朗读的内容。' } }
      }
      const audio = await client.synthesizeSpeech(apiKey, request)
      return { ok: true, value: { audio, mimeType: 'audio/wav' } }
    } catch (error) {
      return errorResult(error)
    }
  })

  ipcMain.handle(IPC.speechAsr, async (_event, audio: Uint8Array): Promise<IpcResult<{ text: string; durationMs?: number }>> => {
    try {
      const apiKey = settings.getApiKey()
      if (!apiKey) {
        return { ok: false, error: { code: 'invalid_key', message: '请先配置 API Key。' } }
      }
      const bytes = audio instanceof Uint8Array ? audio : new Uint8Array(audio)
      if (!bytes.byteLength) {
        return { ok: false, error: { code: 'bad_request', message: '没有录到声音，请重试。' } }
      }
      if (bytes.byteLength > 8 * 1024 * 1024) {
        return { ok: false, error: { code: 'bad_request', message: '录音超过 8 MB 上限。' } }
      }
      return { ok: true, value: await client.recognizeSpeech(apiKey, bytes) }
    } catch (error) {
      return errorResult(error)
    }
  })

  ipcMain.handle(IPC.openExternal, async (_event, url: unknown) => {
    if (typeof url === 'string') {
      await openExternalSafely(url)
    }
  })

  ipcMain.handle(IPC.setResolvedTheme, (_event, theme: ResolvedTheme) => {
    applyWindowTheme(theme === 'light' ? 'light' : 'dark')
  })
}

function createWindow(): void {
  const dark = nativeTheme.shouldUseDarkColors
  const palette = dark ? CHROME.dark : CHROME.light
  const iconPath = join(__dirname, '../../build/icon.png')

  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 1040,
    minHeight: 700,
    show: false,
    backgroundColor: palette.background,
    title: 'DeepSeek Desktop',
    icon: existsSync(iconPath) ? iconPath : undefined,
    titleBarStyle: 'hidden',
    titleBarOverlay:
      process.platform === 'win32'
        ? { color: palette.background, symbolColor: palette.symbol, height: 40 }
        : undefined,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      devTools: true
    }
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    for (const [streamId, entry] of activeStreams) {
      if (entry.sender.isDestroyed()) {
        entry.controller.abort()
        activeStreams.delete(streamId)
      }
    }
    mainWindow = null
  })

  const contents = mainWindow.webContents
  contents.setWindowOpenHandler(({ url }) => {
    void openExternalSafely(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', (event, url) => {
    const current = contents.getURL()
    const devOrigin = process.env.ELECTRON_RENDERER_URL
    const isAllowedDev = Boolean(devOrigin && url.startsWith(devOrigin))
    if (url !== current && !isAllowedDev) {
      event.preventDefault()
      void openExternalSafely(url)
    }
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())

  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (devUrl) {
    void mainWindow.loadURL(devUrl)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  void app.whenReady().then(() => {
    settings = new SettingsStore(join(app.getPath('userData'), 'settings.json'))
    nativeTheme.themeSource = settings.getPublic().theme

    const ses = session.defaultSession
    const allowedPermissions = new Set(['media', 'clipboard-sanitized-write', 'clipboard-read'])
    ses.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(allowedPermissions.has(permission))
    })
    ses.setPermissionCheckHandler((_wc, permission) => allowedPermissions.has(permission))

    if (process.platform !== 'darwin') {
      Menu.setApplicationMenu(null)
    }

    registerIpc()
    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
      }
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })

  app.on('before-quit', () => {
    for (const entry of activeStreams.values()) {
      entry.controller.abort()
    }
    activeStreams.clear()
  })
}
