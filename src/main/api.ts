import { buildMessageRequestBody, hasFileInputs } from '../shared/chat'
import type {
  ApiErrorCode,
  AsrResult,
  ChatError,
  StartChatPayload,
  StreamEvent,
  TtsRequest,
  UploadRequest,
  UploadResult
} from '../shared/types'
import { SseParser } from './sse'

export const FILES_BETA = 'files-api-2025-04-14'

export class ApiRequestError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly status?: number,
    readonly detail?: string
  ) {
    super(message)
    this.name = 'ApiRequestError'
  }
}

export function mapHttpError(status: number, serverMessage?: string): ChatError {
  if (status === 401 || status === 403) {
    return { code: 'invalid_key', message: 'API Key 无效或已失效，请到设置中更换。', status }
  }
  if (status === 402) {
    return { code: 'insufficient_balance', message: '账户余额不足，请前往 DeepSeek 开放平台充值后重试。', status }
  }
  if (status === 429) {
    return { code: 'rate_limit', message: '请求过于频繁，请稍后再试。', status }
  }
  if (status >= 500) {
    return {
      code: 'server',
      message: 'DeepSeek 服务暂时不可用，请稍后重试。',
      status,
      detail: serverMessage
    }
  }
  if (status === 400 || status === 404 || status === 405 || status === 409 || status === 413 || status === 422) {
    return {
      code: 'bad_request',
      message: serverMessage?.trim() || '请求参数有误，请调整后重试。',
      status,
      detail: serverMessage
    }
  }
  return {
    code: 'unknown',
    message: serverMessage?.trim() || `请求失败（HTTP ${status}）。`,
    status,
    detail: serverMessage
  }
}

export function toChatError(error: unknown): ChatError {
  if (error instanceof ApiRequestError) {
    return { code: error.code, message: error.message, detail: error.detail, status: error.status }
  }
  if (error instanceof Error) {
    if (error.name === 'AbortError') {
      return { code: 'aborted', message: '已停止生成。' }
    }
    return { code: 'unknown', message: error.message || '发生了未知错误，请重试。' }
  }
  return { code: 'unknown', message: '发生了未知错误，请重试。' }
}

function networkError(error: unknown, signal?: AbortSignal): ApiRequestError {
  if (signal?.aborted || (error instanceof Error && error.name === 'AbortError')) {
    return new ApiRequestError('aborted', '已停止生成。')
  }
  return new ApiRequestError('network', '无法连接到 DeepSeek 服务，请检查网络或代理设置。')
}

async function readServerMessage(response: Response): Promise<string> {
  const text = await response.text().catch(() => '')
  if (!text) {
    return response.statusText
  }
  try {
    const body = JSON.parse(text) as { error?: { message?: unknown }; message?: unknown }
    if (typeof body.error?.message === 'string') {
      return body.error.message
    }
    if (typeof body.message === 'string') {
      return body.message
    }
  } catch {
    // 非 JSON 错误体直接使用原文
  }
  return text.slice(0, 500)
}

export function clipSpeechText(text: string, maxUnits = 9600): string {
  let units = 0
  let out = ''
  for (const char of text) {
    const weight = /[\u3400-\u9fff]/.test(char) ? 2 : 1
    if (units + weight > maxUnits) {
      break
    }
    units += weight
    out += char
  }
  return out
}

type FetchLike = typeof fetch

export class DeepSeekClient {
  constructor(
    private readonly baseUrl: string,
    private readonly fetchImpl: FetchLike = fetch
  ) {}

  private url(path: string): string {
    return `${this.baseUrl}${path}`
  }

  private async httpError(response: Response): Promise<ApiRequestError> {
    const serverMessage = await readServerMessage(response)
    const mapped = mapHttpError(response.status, serverMessage)
    return new ApiRequestError(mapped.code, mapped.message, mapped.status, mapped.detail)
  }

  async verifyKey(apiKey: string, signal?: AbortSignal): Promise<void> {
    let response: Response
    try {
      response = await this.fetchImpl(this.url('/models'), {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}` },
        signal
      })
    } catch (error) {
      throw networkError(error, signal)
    }
    if (!response.ok) {
      throw await this.httpError(response)
    }
  }

  async *streamMessage(apiKey: string, payload: StartChatPayload, signal: AbortSignal): AsyncGenerator<StreamEvent> {
    const body = buildMessageRequestBody(payload)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    }
    if (hasFileInputs(payload.messages)) {
      headers['anthropic-beta'] = FILES_BETA
    }
    let response: Response
    try {
      response = await this.fetchImpl(this.url('/anthropic/v1/messages'), {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal
      })
    } catch (error) {
      throw networkError(error, signal)
    }
    if (!response.ok) {
      throw await this.httpError(response)
    }
    const contentType = response.headers.get('content-type') ?? ''
    if (!response.body || !contentType.includes('text/event-stream')) {
      throw new ApiRequestError('protocol', '服务端返回了非流式响应，请稍后重试。')
    }

    const decoder = new TextDecoder()
    const parser = new SseParser()
    let sawStop = false

    const convert = (message: { data: string }): StreamEvent | null => {
      let payload: unknown
      try {
        payload = JSON.parse(message.data)
      } catch {
        return null
      }
      if (typeof payload !== 'object' || payload === null) {
        return null
      }
      const record = payload as Record<string, unknown>
      if (record.type === 'error' || (typeof record.error === 'object' && record.error !== null)) {
        const errorBody = record.error as { message?: unknown } | undefined
        const text = typeof errorBody?.message === 'string' ? errorBody.message : '生成过程中服务端返回错误。'
        throw new ApiRequestError('server', text)
      }
      const type = record.type
      if (typeof type !== 'string') {
        return null
      }
      if (type === 'message_stop') {
        sawStop = true
      }
      if (
        type === 'message_start' ||
        type === 'content_block_start' ||
        type === 'content_block_delta' ||
        type === 'content_block_stop' ||
        type === 'message_delta' ||
        type === 'message_stop' ||
        type === 'ping'
      ) {
        return record as unknown as StreamEvent
      }
      return null
    }

    try {
      const stream = response.body as unknown as AsyncIterable<Uint8Array>
      for await (const chunk of stream) {
        for (const message of parser.feed(decoder.decode(chunk, { stream: true }))) {
          const event = convert(message)
          if (event) {
            yield event
          }
        }
      }
      for (const message of parser.feed(decoder.decode()).concat(parser.flush())) {
        const event = convert(message)
        if (event) {
          yield event
        }
      }
    } catch (error) {
      if (error instanceof ApiRequestError) {
        throw error
      }
      if (signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
        throw new ApiRequestError('aborted', '已停止生成。')
      }
      throw new ApiRequestError('interrupted', '连接中断，请重试。')
    }

    if (!sawStop) {
      throw new ApiRequestError('interrupted', '连接中断，请重试。')
    }
  }

  async uploadFile(apiKey: string, request: UploadRequest, signal?: AbortSignal): Promise<UploadResult> {
    const form = new FormData()
    if (request.purpose) {
      form.append('purpose', request.purpose)
    }
    const bytes = new Uint8Array(request.data)
    const blob = new Blob([bytes], { type: request.mimeType || 'application/octet-stream' })
    form.append('file', blob, request.name)
    let response: Response
    try {
      response = await this.fetchImpl(this.url('/anthropic/v1/files'), {
        method: 'POST',
        headers: { 'x-api-key': apiKey, 'anthropic-beta': FILES_BETA },
        body: form,
        signal
      })
    } catch (error) {
      throw networkError(error, signal)
    }
    if (!response.ok) {
      throw await this.httpError(response)
    }
    const body = (await response.json()) as { id?: unknown }
    if (typeof body.id !== 'string' || !body.id) {
      throw new ApiRequestError('protocol', '文件上传成功但响应缺少 file_id。')
    }
    return { fileId: body.id }
  }

  async synthesizeSpeech(apiKey: string, request: TtsRequest, signal?: AbortSignal): Promise<Uint8Array> {
    let response: Response
    try {
      response = await this.fetchImpl(this.url('/v1/tools/tts'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: clipSpeechText(request.text),
          voice_id: request.voiceId,
          format: 'wav',
          filter_markdown: true
        }),
        signal
      })
    } catch (error) {
      throw networkError(error, signal)
    }
    if (!response.ok) {
      throw await this.httpError(response)
    }
    return new Uint8Array(await response.arrayBuffer())
  }

  async recognizeSpeech(apiKey: string, audio: Uint8Array, signal?: AbortSignal): Promise<AsrResult> {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(audio)], { type: 'audio/wav' }), 'speech.wav')
    let response: Response
    try {
      response = await this.fetchImpl(this.url('/v1/tools/asr'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
        signal
      })
    } catch (error) {
      throw networkError(error, signal)
    }
    if (!response.ok) {
      throw await this.httpError(response)
    }
    const body = (await response.json()) as { text?: unknown; duration_ms?: unknown }
    return {
      text: typeof body.text === 'string' ? body.text : '',
      durationMs: typeof body.duration_ms === 'number' ? body.duration_ms : undefined
    }
  }
}
