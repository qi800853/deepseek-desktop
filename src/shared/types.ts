import type { ChatModel, ResolvedTheme, ThemePreference, ThinkingEffort, VoiceId } from './constants'

// ---------- Messages API 响应块 ----------

export interface TextCitation {
  type: 'web_search_result_location'
  url: string
  title: string | null
  cited_text: string
  encrypted_index: string
}

export interface TextBlock {
  type: 'text'
  text: string
  citations?: TextCitation[]
}

export interface ThinkingBlock {
  type: 'thinking'
  thinking: string
  signature: string
  startedAt: number
  endedAt?: number
}

export type ServerToolKind = 'search' | 'deep_search' | 'read_link' | 'image_search' | 'deep_image_search'

export type ServerToolInput =
  | { action: 'search'; query?: string; queries: string[] }
  | { action: 'open_page'; url: string }
  | { action: 'find_in_page'; url: string; pattern: string }
  | { action: 'read_link'; url: string }

export interface ServerToolUseBlock {
  type: 'server_tool_use'
  id: string
  name: 'deepseek_web_search' | 'deepseek_read_url'
  input: ServerToolInput
  caller?: { type: 'direct' }
  kind: ServerToolKind
}

export interface WebSearchResult {
  type: 'web_search_result'
  title: string
  url: string
  image_url?: string
  snippet?: string
  site_icon?: string | null
  site_name?: string | null
  encrypted_content?: string
  page_age?: string | null
}

export interface WebSearchToolResultError {
  type: 'web_search_tool_result_error'
  error_code: string
}

export interface WebSearchToolResultBlock {
  type: 'web_search_tool_result'
  tool_use_id: string
  content: (WebSearchResult | WebSearchToolResultError)[]
  kind: 'search' | 'deep_search' | 'image_search' | 'deep_image_search'
}

export interface WebFetchResult {
  type: 'web_fetch_result'
  url: string
  content: {
    type: 'document'
    source: { type: 'text'; media_type: 'text/plain'; data: string }
    title: string | null
  }
  published_at: string | null
}

export interface WebFetchToolResultError {
  type: 'web_fetch_tool_result_error'
  error_code: string
}

export interface WebFetchToolResultBlock {
  type: 'web_fetch_tool_result'
  tool_use_id: string
  content: WebFetchResult | WebFetchToolResultError
  kind: 'read_link' | 'deep_search'
  signature?: string
}

export type ReplyBlock =
  | TextBlock
  | ThinkingBlock
  | ServerToolUseBlock
  | WebSearchToolResultBlock
  | WebFetchToolResultBlock

export interface TokenUsage {
  input_tokens: number
  cache_creation_input_tokens?: number
  cache_read_input_tokens?: number
  output_tokens: number
  output_tokens_details?: { thinking_tokens?: number; safety_tokens?: number }
  server_tool_use?: {
    web_search_requests?: number
    tool_search?: number
    web_fetch_requests?: number
    tool_fetch?: number
    tool_image_search?: number
  }
}

// ---------- 请求参数 ----------

export type ApiContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'file'; file_id: string } }
  | { type: 'document'; source: { type: 'file'; file_id: string } }

export type ApiMessage =
  | { role: 'latest_reminder'; content: string }
  | { role: 'user'; content: string | ApiContentBlock[] }
  | { role: 'assistant'; content: ApiAssistantBlock[] }

export type ApiAssistantBlock =
  | { type: 'text'; text: string }
  | ThinkingBlock
  | Pick<ServerToolUseBlock, 'type' | 'id' | 'name' | 'input' | 'kind'>
  | WebSearchToolResultBlock
  | WebFetchToolResultBlock

export interface StartChatPayload {
  streamId: string
  model: ChatModel
  thinking: ThinkingEffort
  webSearch: boolean
  title: boolean
  messages: ApiMessage[]
}

// ---------- 流式事件 ----------

export type StopReason = 'end_turn' | 'max_tokens' | 'tool_use' | 'refusal' | 'stop_sequence'

export type ContentBlockStart =
  | TextBlock
  | Omit<ThinkingBlock, 'startedAt' | 'endedAt'>
  | ServerToolUseBlock
  | WebSearchToolResultBlock
  | WebFetchToolResultBlock
  | { type: 'tool_use'; id: string; name: string; input: unknown }

export type ContentBlockDelta =
  | { type: 'text_delta'; text: string }
  | { type: 'thinking_delta'; thinking: string }
  | { type: 'signature_delta'; signature: string }
  | { type: 'citations_delta'; citation: TextCitation }
  | { type: 'input_json_delta'; partial_json: string }

export type ApiErrorCode =
  | 'invalid_key'
  | 'insufficient_balance'
  | 'rate_limit'
  | 'network'
  | 'server'
  | 'bad_request'
  | 'aborted'
  | 'interrupted'
  | 'protocol'
  | 'unknown'

export interface ChatError {
  code: ApiErrorCode
  message: string
  detail?: string
  status?: number
}

export type StreamEvent =
  | { type: 'message_start'; message: { id: string; model: string; usage?: TokenUsage } }
  | { type: 'content_block_start'; index: number; content_block: ContentBlockStart }
  | { type: 'content_block_delta'; index: number; delta: ContentBlockDelta }
  | { type: 'content_block_stop'; index: number }
  | {
      type: 'message_delta'
      delta: { stop_reason: StopReason; stop_sequence: null; stop_details?: unknown; title?: string }
      usage?: TokenUsage
    }
  | { type: 'message_stop' }
  | { type: 'ping' }
  | { type: 'error'; error: ChatError }

export interface ChatEventEnvelope {
  streamId: string
  event: StreamEvent
}

// ---------- 本地会话模型 ----------

export type AttachmentKind = 'image' | 'document'

export interface Attachment {
  id: string
  kind: AttachmentKind
  name: string
  mimeType: string
  size: number
  fileId?: string
  previewUrl?: string
  status: 'uploading' | 'ready' | 'error'
  error?: string
}

export interface UserMessage {
  id: string
  role: 'user'
  content: string
  attachments?: Attachment[]
  createdAt: number
}

export type AssistantStatus = 'streaming' | 'done' | 'aborted' | 'error' | 'refused'

export interface AssistantMessage {
  id: string
  role: 'assistant'
  blocks: ReplyBlock[]
  status: AssistantStatus
  stopReason?: StopReason
  usage?: TokenUsage
  error?: ChatError
  createdAt: number
  finishedAt?: number
  model: ChatModel
  thinking: ThinkingEffort
  webSearch: boolean
}

export type ChatMessage = UserMessage | AssistantMessage

export interface Conversation {
  id: string
  title: string
  titleLocked?: boolean
  createdAt: number
  updatedAt: number
  pinned?: boolean
  model: ChatModel
  thinking: ThinkingEffort
  webSearch: boolean
  messages: ChatMessage[]
}

// ---------- 设置与 IPC 数据 ----------

export interface PublicSettings {
  onboarded: boolean
  hasApiKey: boolean
  apiKeyMasked: string
  apiKeySource: 'settings' | 'env' | 'none'
  defaultModel: ChatModel
  defaultEffort: ThinkingEffort
  defaultWebSearch: boolean
  theme: ThemePreference
  voiceId: VoiceId
}

export type SettingsPatch = Partial<
  Pick<PublicSettings, 'onboarded' | 'defaultModel' | 'defaultEffort' | 'defaultWebSearch' | 'theme' | 'voiceId'>
>

export interface AppInfo {
  version: string
  platform: string
  apiOrigin: string
  isCustomBaseUrl: boolean
  repoUrl: string
}

export interface UploadRequest {
  name: string
  mimeType: string
  kind: AttachmentKind
  purpose: 'text_recognition' | 'rich_layout_recognition' | 'user_data' | null
  data: Uint8Array
}

export interface UploadResult {
  fileId: string
}

export interface TtsRequest {
  text: string
  voiceId: VoiceId
}

export interface TtsResult {
  audio: Uint8Array
  mimeType: string
}

export interface AsrResult {
  text: string
  durationMs?: number
}

export interface SaveTextRequest {
  defaultName: string
  content: string
  filters?: { name: string; extensions: string[] }[]
}

export interface SaveTextResult {
  saved: boolean
  path?: string
}

export type IpcResult<T> = { ok: true; value: T } | { ok: false; error: ChatError }

export interface DeepseekDesktopApi {
  getAppInfo(): Promise<AppInfo>
  getSettings(): Promise<PublicSettings>
  saveSettings(patch: SettingsPatch): Promise<PublicSettings>
  setApiKey(apiKey: string): Promise<IpcResult<PublicSettings>>
  clearApiKey(): Promise<PublicSettings>
  startChat(payload: StartChatPayload): Promise<IpcResult<{ streamId: string }>>
  abortChat(streamId: string): Promise<void>
  onChatEvent(listener: (envelope: ChatEventEnvelope) => void): () => void
  uploadFile(request: UploadRequest): Promise<IpcResult<UploadResult>>
  saveTextFile(request: SaveTextRequest): Promise<SaveTextResult>
  synthesizeSpeech(request: TtsRequest): Promise<IpcResult<TtsResult>>
  recognizeSpeech(audio: Uint8Array): Promise<IpcResult<AsrResult>>
  openExternal(url: string): Promise<void>
  setResolvedTheme(theme: ResolvedTheme): Promise<void>
}
