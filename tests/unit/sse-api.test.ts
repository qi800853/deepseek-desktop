import { describe, expect, it, vi } from 'vitest'
import { ApiRequestError, DeepSeekClient, clipSpeechText, mapHttpError } from '../../src/main/api'
import { SseParser } from '../../src/main/sse'
import type { StartChatPayload, StreamEvent } from '../../src/shared/types'

function sseResponse(frames: Array<{ event?: string; data: string }>, split = 17): Response {
  const text = frames
    .map((frame) => `${frame.event ? `event: ${frame.event}\n` : ''}data: ${frame.data}\n\n`)
    .join('')
  const encoder = new TextEncoder()
  const chunks = text.match(new RegExp(`[\\s\\S]{1,${split}}`, 'g')) ?? []
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    }
  })
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } })
}

const jsonResponse = (status: number, payload: unknown): Response =>
  new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } })

async function collectEvents(generator: AsyncGenerator<StreamEvent>): Promise<StreamEvent[]> {
  const events: StreamEvent[] = []
  for await (const event of generator) {
    events.push(event)
  }
  return events
}

const basePayload = (overrides: Partial<StartChatPayload> = {}): StartChatPayload => ({
  streamId: 'stream_1',
  model: 'deepseek-flash',
  thinking: 'max',
  webSearch: true,
  title: true,
  messages: [{ role: 'user', content: '你好' }],
  ...overrides
})

describe('SseParser', () => {
  it('parses chunked SSE with CRLF, comments and multi-line data', () => {
    const parser = new SseParser()
    const messages = [
      ...parser.feed('event: message_start\r\ndata: {"type":"message_start"}\r\n\r\n: keep-alive\r\n\r\n'),
      ...parser.feed('event: message_delta\ndata: line1\ndata: line2\n\n'),
      ...parser.feed('data: tail')
    ]
    expect(messages).toEqual([
      { event: 'message_start', data: '{"type":"message_start"}' },
      { event: 'message_delta', data: 'line1\nline2' }
    ])
    expect(parser.flush()).toEqual([{ event: 'message', data: 'tail' }])
    expect(parser.flush()).toEqual([])
  })
})

describe('error mapping and TTS clipping', () => {
  it('maps HTTP statuses to actionable error codes', () => {
    expect(mapHttpError(401)).toMatchObject({ code: 'invalid_key' })
    expect(mapHttpError(403)).toMatchObject({ code: 'invalid_key' })
    expect(mapHttpError(402)).toMatchObject({ code: 'insufficient_balance' })
    expect(mapHttpError(429)).toMatchObject({ code: 'rate_limit' })
    expect(mapHttpError(503, 'busy')).toMatchObject({ code: 'server', message: 'DeepSeek 服务暂时不可用，请稍后重试。' })
    expect(mapHttpError(400, 'bad field')).toMatchObject({ code: 'bad_request', message: 'bad field' })
    expect(mapHttpError(418)).toMatchObject({ code: 'unknown' })
  })

  it('clips TTS text by billing weight (Chinese counts as two)', () => {
    expect(clipSpeechText('你好abc', 5)).toBe('你好a')
    expect(clipSpeechText('abc', 5)).toBe('abc')
    expect(clipSpeechText('你好', 3)).toBe('你')
  })
})

describe('DeepSeekClient', () => {
  it('verifies API keys against GET /models and maps 401', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(200, { data: [{ id: 'deepseek-flash' }] }))
      .mockResolvedValueOnce(jsonResponse(401, { error: { message: 'Authentication Fails' } }))
    const client = new DeepSeekClient('https://api.example.test', fetchMock)
    await expect(client.verifyKey('sk-valid-123456')).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.test/models',
      expect.objectContaining({ method: 'GET', headers: { Authorization: 'Bearer sk-valid-123456' } })
    )
    await expect(client.verifyKey('sk-bad-123456')).rejects.toMatchObject({
      name: 'ApiRequestError',
      code: 'invalid_key',
      status: 401
    })
  })

  it('maps network failures to a friendly network error', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed'))
    const client = new DeepSeekClient('https://api.example.test', fetchMock)
    await expect(client.verifyKey('sk-valid-123456')).rejects.toMatchObject({ code: 'network' })
  })

  it('streams Messages API events and sends model/thinking/tools/title flags', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      sseResponse([
        { event: 'message_start', data: JSON.stringify({ type: 'message_start', message: { id: 'm1', model: 'deepseek-flash' } }) },
        { event: 'ping', data: '{"type":"ping"}' },
        { event: 'content_block_start', data: JSON.stringify({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }) },
        { event: 'content_block_delta', data: JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '你好' } }) },
        { event: 'content_block_stop', data: JSON.stringify({ type: 'content_block_stop', index: 0 }) },
        { event: 'message_delta', data: JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null, title: '问候' } }) },
        { event: 'message_stop', data: '{"type":"message_stop"}' }
      ])
    )
    const client = new DeepSeekClient('https://api.example.test', fetchMock)
    const controller = new AbortController()
    const events = await collectEvents(
      client.streamMessage(
        'sk-valid-123456',
        basePayload({
          messages: [
            {
              role: 'user',
              content: [
                { type: 'image', source: { type: 'file', file_id: 'file-api-1' } },
                { type: 'text', text: '看图' }
              ]
            }
          ]
        }),
        controller.signal
      )
    )
    expect(events.map((event) => event.type)).toEqual([
      'message_start',
      'ping',
      'content_block_start',
      'content_block_delta',
      'content_block_stop',
      'message_delta',
      'message_stop'
    ])

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.example.test/anthropic/v1/messages')
    expect(init?.method).toBe('POST')
    const headers = init?.headers as Record<string, string>
    expect(headers['x-api-key']).toBe('sk-valid-123456')
    expect(headers['anthropic-beta']).toBe('files-api-2025-04-14')
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>
    expect(body).toMatchObject({
      model: 'deepseek-flash',
      thinking: { type: 'enabled' },
      output_config: { effort: 'max' },
      title: { enabled: true },
      safety_check: { level: 'high' },
      stream: true
    })
    expect(body.tools).toEqual([
      { type: 'deepseek_web_search', name: 'deepseek_web_search' },
      { type: 'deepseek_read_url', name: 'deepseek_read_url' }
    ])
  })

  it('omits files beta header and tools for plain non-thinking requests', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      sseResponse([{ event: 'message_stop', data: '{"type":"message_stop"}' }])
    )
    const client = new DeepSeekClient('https://api.example.test', fetchMock)
    const events = await collectEvents(
      client.streamMessage('sk-valid-123456', basePayload({ thinking: 'off', webSearch: false, title: false }), new AbortController().signal)
    )
    expect(events).toHaveLength(1)
    const [, init] = fetchMock.mock.calls[0]
    const headers = init?.headers as Record<string, string>
    expect(headers['anthropic-beta']).toBeUndefined()
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>
    expect(body.thinking).toEqual({ type: 'disabled' })
    expect(body.output_config).toBeUndefined()
    expect(body.tools).toBeUndefined()
    expect(body.title).toBeUndefined()
  })

  it('reports interrupted streams when message_stop never arrives', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      sseResponse([{ event: 'message_start', data: JSON.stringify({ type: 'message_start', message: { id: 'm1', model: 'deepseek-flash' } }) }])
    )
    const client = new DeepSeekClient('https://api.example.test', fetchMock)
    await expect(
      collectEvents(client.streamMessage('sk-valid-123456', basePayload(), new AbortController().signal))
    ).rejects.toMatchObject({ code: 'interrupted' })
  })

  it('surfaces SSE error frames with the server message', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      sseResponse([{ event: 'error', data: JSON.stringify({ type: 'error', error: { message: '生成超时，请重试' } }) }])
    )
    const client = new DeepSeekClient('https://api.example.test', fetchMock)
    await expect(
      collectEvents(client.streamMessage('sk-valid-123456', basePayload(), new AbortController().signal))
    ).rejects.toMatchObject({ code: 'server', message: '生成超时，请重试' })
  })

  it('maps HTTP errors before reading the stream', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(402, { error: { message: 'Insufficient Balance' } }))
    const client = new DeepSeekClient('https://api.example.test', fetchMock)
    await expect(
      collectEvents(client.streamMessage('sk-valid-123456', basePayload(), new AbortController().signal))
    ).rejects.toMatchObject({ code: 'insufficient_balance', status: 402 })
  })

  it('uploads files with purpose before file and returns file id', async () => {
    let captured: RequestInit | undefined
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
      captured = init
      return jsonResponse(200, { id: 'file-api-9' })
    })
    const client = new DeepSeekClient('https://api.example.test', fetchMock)
    const result = await client.uploadFile('sk-valid-123456', {
      name: 'report.pdf',
      mimeType: 'application/pdf',
      kind: 'document',
      purpose: 'text_recognition',
      data: new Uint8Array([1, 2, 3])
    })
    expect(result).toEqual({ fileId: 'file-api-9' })
    expect(captured?.method).toBe('POST')
    expect((captured?.headers as Record<string, string> | undefined)?.['anthropic-beta']).toBe('files-api-2025-04-14')
    const form = captured?.body as FormData
    expect([...form.keys()]).toEqual(['purpose', 'file'])
    expect(form.get('purpose')).toBe('text_recognition')
    expect(form.get('file')).toBeInstanceOf(File)
  })

  it('calls TTS and ASR endpoints and returns audio/text', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    fetchMock.mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { 'Content-Type': 'audio/wav' } }))
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { request_id: 'r1', text: '你好世界', duration_ms: 1200 }))
    const client = new DeepSeekClient('https://api.example.test', fetchMock)

    const audio = await client.synthesizeSpeech('sk-valid-123456', { text: '你好', voiceId: 'tide' })
    expect([...audio]).toEqual([1, 2, 3, 4])
    const [ttsUrl, ttsInit] = fetchMock.mock.calls[0]
    expect(ttsUrl).toBe('https://api.example.test/v1/tools/tts')
    expect(JSON.parse(String(ttsInit?.body))).toMatchObject({ text: '你好', voice_id: 'tide', format: 'wav', filter_markdown: true })

    const asr = await client.recognizeSpeech('sk-valid-123456', new Uint8Array([9, 8, 7]))
    expect(asr).toEqual({ text: '你好世界', durationMs: 1200 })
    const [asrUrl, asrInit] = fetchMock.mock.calls[1]
    expect(asrUrl).toBe('https://api.example.test/v1/tools/asr')
    expect((asrInit?.body as FormData | undefined)?.get('file')).toBeInstanceOf(File)
  })

  it('turns aborts into abort errors', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => {
      controller.abort()
      const error = new Error('aborted')
      error.name = 'AbortError'
      throw error
    })
    const client = new DeepSeekClient('https://api.example.test', fetchMock)
    const error = await client.verifyKey('sk-valid-123456', controller.signal).catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(ApiRequestError)
    expect((error as ApiRequestError).code).toBe('aborted')
  })
})
