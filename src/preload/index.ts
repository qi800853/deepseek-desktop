import { contextBridge, ipcRenderer } from 'electron'
import type { ResolvedTheme } from '../shared/constants'
import { IPC } from '../shared/ipc'
import type {
  AppInfo,
  AsrResult,
  ChatEventEnvelope,
  DeepseekDesktopApi,
  IpcResult,
  PublicSettings,
  SaveTextRequest,
  SaveTextResult,
  SettingsPatch,
  StartChatPayload,
  TtsRequest,
  TtsResult,
  UploadRequest,
  UploadResult
} from '../shared/types'

const api: DeepseekDesktopApi = {
  getAppInfo: () => ipcRenderer.invoke(IPC.appInfo) as Promise<AppInfo>,
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet) as Promise<PublicSettings>,
  saveSettings: (patch: SettingsPatch) => ipcRenderer.invoke(IPC.settingsSave, patch) as Promise<PublicSettings>,
  setApiKey: (apiKey: string) => ipcRenderer.invoke(IPC.settingsSetApiKey, apiKey) as Promise<IpcResult<PublicSettings>>,
  clearApiKey: () => ipcRenderer.invoke(IPC.settingsClearApiKey) as Promise<PublicSettings>,
  startChat: (payload: StartChatPayload) =>
    ipcRenderer.invoke(IPC.chatStart, payload) as Promise<IpcResult<{ streamId: string }>>,
  abortChat: (streamId: string) => ipcRenderer.invoke(IPC.chatAbort, streamId) as Promise<void>,
  onChatEvent: (listener: (envelope: ChatEventEnvelope) => void) => {
    const wrapped = (_event: unknown, envelope: ChatEventEnvelope) => listener(envelope)
    ipcRenderer.on(IPC.chatEvent, wrapped)
    return () => {
      ipcRenderer.removeListener(IPC.chatEvent, wrapped)
    }
  },
  uploadFile: (request: UploadRequest) =>
    ipcRenderer.invoke(IPC.filesUpload, request) as Promise<IpcResult<UploadResult>>,
  saveTextFile: (request: SaveTextRequest) =>
    ipcRenderer.invoke(IPC.filesSaveText, request) as Promise<SaveTextResult>,
  synthesizeSpeech: (request: TtsRequest) =>
    ipcRenderer.invoke(IPC.speechTts, request) as Promise<IpcResult<TtsResult>>,
  recognizeSpeech: (audio: Uint8Array) => ipcRenderer.invoke(IPC.speechAsr, audio) as Promise<IpcResult<AsrResult>>,
  openExternal: (url: string) => ipcRenderer.invoke(IPC.openExternal, url) as Promise<void>,
  setResolvedTheme: (theme: ResolvedTheme) => ipcRenderer.invoke(IPC.setResolvedTheme, theme) as Promise<void>
}

contextBridge.exposeInMainWorld('deepseekDesktop', api)
