import { describe, expect, it } from 'vitest'
import {
  applyStreamEvent,
  buildConversationTitle,
  buildMessageRequestBody,
  buildReplyView,
  buildRequestMessages,
  finishAssistant,
  formatLatestReminder,
  hasFileInputs,
  isUsableAssistant
} from '../../src/shared/chat'
import type {
  AssistantMessage,
  Attachment,
  ChatMessage,
  ServerToolUseBlock,
  StartChatPayload,
  StreamEvent,
  TextBlock,
  ThinkingBlock,
  UserMessage,
  WebFetchToolResultBlock,
  WebSearchToolResultBlock
} from '../../src/shared/types'

const attachment = (overrides: Partial<Attachment>): Attachment => ({
  id: 'att_1',
  kind: 'image',
  name: 'photo.png',
  mimeType: 'image/png',
  size: 1024,
  fileId: 'file-api-1',
  status: 'ready',
  ...overrides
})

const user = (id: string, content: string, attachments?: Attachment[]): UserMessage => ({
  id,
  role: 'user',
  content,
  attachments,
  createdAt: 1
})

const assistant = (id: string, blocks: AssistantMessage['blocks'], overrides: Partial<AssistantMessage> = {}): AssistantMessage => ({
  id,
  role: 'assistant',
  blocks,
  status: 'done',
  createdAt: 1,
  model: 'deepseek-flash',
  thinking: 'high',
  webSearch: true,
  ...overrides
})

const text = (value: string, citations?: TextBlock['citations']): TextBlock => ({
  type: 'text',
  text: value,
  ...(citations ? { citations } : {})
})

const thinking = (value: string): ThinkingBlock => ({
  type: 'thinking',
  thinking: value,
  signature: 'sig',
  startedAt: 100,
  endedAt: 200
})

const searchUse: ServerToolUseBlock = {
  type: 'server_tool_use',
  id: 'srvtoolu_s_1',
  name: 'deepseek_web_search',
  input: { action: 'search', queries: ['DeepSeek V4.1'] },
  kind: 'search'
}

const readUse: ServerToolUseBlock = {
  type: 'server_tool_use',
  id: 'srvtoolu_rl_1',
  name: 'deepseek_read_url',
  input: { action: 'read_link', url: 'https://example.com/a' },
  kind: 'read_link'
}

const searchResult: WebSearchToolResultBlock = {
  type: 'web_search_tool_result',
  tool_use_id: 'srvtoolu_s_1',
  kind: 'search',
  content: [
    {
      type: 'web_search_result',
      title: 'DeepSeek 更新',
      url: 'https://api-docs.deepseek.com/news',
      snippet: '更新说明',
      site_name: 'DeepSeek API Docs',
      site_icon: null,
      encrypted_content: 'x',
      page_age: null
    }
  ]
}

const readResult = (signature = 'encrypted-page'): WebFetchToolResultBlock => ({
  type: 'web_fetch_tool_result',
  tool_use_id: 'srvtoolu_rl_1',
  kind: 'read_link',
  content: {
    type: 'web_fetch_result',
    url: 'https://example.com/a',
    content: { type: 'document', source: { type: 'text', media_type: 'text/plain', data: '' }, title: '示例页面' },
    published_at: null
  },
  signature
})

describe('buildRequestMessages', () => {
  it('keeps completed pairs, drops failed turns, and inserts latest_reminder before the last user message', () => {
    const history: ChatMessage[] = [
      user('u1', '第一个问题'),
      assistant('a1', [text('第一个回答')]),
      user('u2', '失败的问题'),
      assistant('a2', [], { status: 'error', error: { code: 'network', message: '网络错误' } }),
      user('u3', '第二个问题')
    ]
    const result = buildRequestMessages(history, '2026-12-27,星期日,中国,App,中文')
    expect(result.map((message) => message.role)).toEqual(['user', 'assistant', 'latest_reminder', 'user'])
    expect(result[0]).toEqual({ role: 'user', content: '第一个问题' })
    expect(result[1]).toEqual({ role: 'assistant', content: [{ type: 'text', text: '第一个回答' }] })
    expect(result[2]).toEqual({ role: 'latest_reminder', content: '2026-12-27,星期日,中国,App,中文' })
    expect(result[3]).toEqual({ role: 'user', content: '第二个问题' })
  })

  it('turns attachments into image/document blocks with file_id before the text block', () => {
    const history: ChatMessage[] = [
      user('u1', '看看这些', [
        attachment({ id: 'a1', kind: 'image', fileId: 'file-api-img' }),
        attachment({ id: 'a2', kind: 'document', name: 'report.pdf', fileId: 'file-api-doc' }),
        attachment({ id: 'a3', kind: 'image', fileId: undefined, status: 'error' })
      ])
    ]
    const result = buildRequestMessages(history)
    expect(result).toEqual([
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'file', file_id: 'file-api-img' } },
          { type: 'document', source: { type: 'file', file_id: 'file-api-doc' } },
          { type: 'text', text: '看看这些' }
        ]
      }
    ])
  })

  it('replays text and signed read_link blocks, but drops thinking, search results, and unsigned read links', () => {
    const blocks: AssistantMessage['blocks'] = [
      thinking('内部思考'),
      text('第一段'),
      searchUse,
      searchResult,
      text('第二段'),
      readUse,
      readResult('sig-1'),
      text('第三段')
    ]
    const result = buildRequestMessages([user('u1', '问题'), assistant('a1', blocks), user('u2', '继续')])
    const assistantMessage = result.find((message) => message.role === 'assistant')
    expect(assistantMessage).toBeTruthy()
    if (assistantMessage?.role !== 'assistant') return
    expect(assistantMessage.content.map((block) => block.type)).toEqual([
      'text',
      'text',
      'server_tool_use',
      'web_fetch_tool_result',
      'text'
    ])
    const readBlock = assistantMessage.content.find((block) => block.type === 'web_fetch_tool_result')
    expect(readBlock).toMatchObject({ signature: 'sig-1', kind: 'read_link' })

    const unsigned = buildRequestMessages([
      user('u1', '问题'),
      assistant('a1', [readUse, readResult('')]),
      user('u2', '继续')
    ])
    expect(unsigned.some((message) => message.role === 'assistant')).toBe(false)
  })

  it('drops aborted replies without text and skips empty user messages', () => {
    const history: ChatMessage[] = [
      user('u1', '被停止的问题'),
      assistant('a1', [], { status: 'aborted' }),
      user('u2', '继续')
    ]
    expect(buildRequestMessages(history)).toEqual([{ role: 'user', content: '继续' }])
    expect(buildRequestMessages([user('u3', '   ')])).toEqual([])
  })
})

describe('buildMessageRequestBody', () => {
  const base: StartChatPayload = {
    streamId: 's1',
    model: 'deepseek-flash',
    thinking: 'high',
    webSearch: true,
    title: true,
    messages: [{ role: 'user', content: '你好' }]
  }

  it('enables thinking with effort, web tools, title and safety check', () => {
    const body = buildMessageRequestBody({ ...base, thinking: 'max' })
    expect(body.model).toBe('deepseek-flash')
    expect(body.thinking).toEqual({ type: 'enabled' })
    expect(body.output_config).toEqual({ effort: 'max' })
    expect(body.tools?.map((tool) => tool.type)).toEqual(['deepseek_web_search', 'deepseek_read_url'])
    expect(body.title).toEqual({ enabled: true })
    expect(body.safety_check).toEqual({ level: 'high' })
    expect(body.stream).toBe(true)
  })

  it('disables thinking without output_config and omits tools when web search is off', () => {
    const body = buildMessageRequestBody({ ...base, thinking: 'off', webSearch: false, title: false, model: 'deepseek-v4-pro' })
    expect(body.thinking).toEqual({ type: 'disabled' })
    expect(body.output_config).toBeUndefined()
    expect(body.tools).toBeUndefined()
    expect(body.title).toBeUndefined()
    expect(body.model).toBe('deepseek-v4-pro')
  })

  it('detects file blocks in user messages', () => {
    expect(hasFileInputs(base.messages)).toBe(false)
    expect(
      hasFileInputs([
        {
          role: 'user',
          content: [{ type: 'document', source: { type: 'file', file_id: 'file-api-1' } }]
        }
      ])
    ).toBe(true)
  })
})

describe('stream event merging and reply view', () => {
  const startReply = (): AssistantMessage => ({
    id: 'a1',
    role: 'assistant',
    blocks: [],
    status: 'streaming',
    createdAt: 1,
    model: 'deepseek-flash',
    thinking: 'high',
    webSearch: true
  })

  const events: StreamEvent[] = [
    { type: 'message_start', message: { id: 'msg_1', model: 'deepseek-flash', usage: { input_tokens: 10, output_tokens: 0 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: '先想一想' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'sig' } },
    { type: 'content_block_stop', index: 0 },
    { type: 'content_block_start', index: 1, content_block: searchUse },
    { type: 'content_block_stop', index: 1 },
    { type: 'content_block_start', index: 2, content_block: searchResult },
    { type: 'content_block_stop', index: 2 },
    {
      type: 'content_block_start',
      index: 3,
      content_block: { type: 'text', text: '' }
    },
    { type: 'content_block_delta', index: 3, delta: { type: 'text_delta', text: '这是结论' } },
    {
      type: 'content_block_delta',
      index: 3,
      delta: {
        type: 'citations_delta',
        citation: { type: 'web_search_result_location', url: searchResult.content[0] && 'url' in searchResult.content[0] ? searchResult.content[0].url : '', title: 'DeepSeek 更新', cited_text: '结论', encrypted_index: '' }
      }
    },
    { type: 'content_block_stop', index: 3 },
    {
      type: 'message_delta',
      delta: { stop_reason: 'end_turn', stop_sequence: null, title: '更新要点' },
      usage: { input_tokens: 20, cache_read_input_tokens: 5, output_tokens: 30, output_tokens_details: { thinking_tokens: 12 } }
    },
    { type: 'message_stop' }
  ]

  it('merges stream events into blocks, then builds markdown with citations and sources', () => {
    let reply = startReply()
    const indexes = new Map<number, number>()
    let now = 1000
    for (const event of events) {
      now += 10
      reply = applyStreamEvent(reply, event, now, indexes)
    }
    expect(reply.blocks.map((block) => block.type)).toEqual(['thinking', 'server_tool_use', 'web_search_tool_result', 'text'])
    const thinkingBlock = reply.blocks[0] as ThinkingBlock
    expect(thinkingBlock.thinking).toBe('先想一想')
    expect(thinkingBlock.signature).toBe('sig')
    expect(thinkingBlock.endedAt).toBe(1050)
    expect(reply.stopReason).toBe('end_turn')
    expect(reply.usage?.output_tokens).toBe(30)

    const finished = finishAssistant(reply, 'done', undefined, 2000)
    expect(finished.status).toBe('done')
    expect(finished.finishedAt).toBe(2000)

    const view = buildReplyView(finished)
    expect(view.hasAnswer).toBe(true)
    expect(view.refusal).toBe(false)
    expect(view.sources).toHaveLength(1)
    expect(view.sources[0]).toMatchObject({ index: 1, host: 'api-docs.deepseek.com', siteName: 'DeepSeek API Docs' })
    expect(view.markdown).toBe('这是结论[1](citation://1)')
    expect(view.plainText).toBe('这是结论')
    expect(view.thinkingMs).toBe(30)
  })

  it('marks a refusal reply and ignores unknown blocks', () => {
    let reply = startReply()
    const indexes = new Map<number, number>()
    reply = applyStreamEvent(reply, { type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 't', name: 'x', input: {} } }, 1, indexes)
    expect(reply.blocks).toHaveLength(0)
    reply = applyStreamEvent(reply, { type: 'message_delta', delta: { stop_reason: 'refusal', stop_sequence: null }, usage: undefined }, 2, indexes)
    const refused = finishAssistant(reply, 'done')
    expect(refused.status).toBe('refused')
    expect(buildReplyView(refused).refusal).toBe(true)
    expect(isUsableAssistant(refused)).toBe(false)
  })

  it('numbers sources by appearance and adds citation-only sources after search results', () => {
    const reply = assistant('a1', [
      searchUse,
      searchResult,
      text('段落一', [
        { type: 'web_search_result_location', url: 'https://example.com/new', title: '新来源', cited_text: '段落一', encrypted_index: '' },
        { type: 'web_search_result_location', url: 'https://api-docs.deepseek.com/news', title: 'DeepSeek 更新', cited_text: '段落一', encrypted_index: '' }
      ]),
      text('\n\n段落二', [
        { type: 'web_search_result_location', url: 'https://example.com/new', title: '新来源', cited_text: '段落二', encrypted_index: '' }
      ])
    ])
    const view = buildReplyView(reply)
    expect(view.sources.map((source) => source.url)).toEqual([
      'https://api-docs.deepseek.com/news',
      'https://example.com/new'
    ])
    expect(view.markdown).toBe('段落一[1](citation://1)[2](citation://2)\n\n段落二[2](citation://2)')
    expect(view.plainText).toBe('段落一\n\n段落二')
  })
})

describe('small helpers', () => {
  it('formats a deterministic latest reminder with an API-valid platform and Chinese weekday', () => {
    const date = new Date(2026, 11, 27, 12)
    expect(formatLatestReminder(date)).toBe('2026-12-27,星期日,中国,App,中文')
    expect(formatLatestReminder(date, 'Web')).toBe('2026-12-27,星期日,中国,Web,中文')
    expect(formatLatestReminder(date)).toMatch(/^\d{4}-\d{2}-\d{2},星期[一二三四五六日],.*,(App|Web),中文$/)
  })

  it('builds a readable conversation title', () => {
    expect(buildConversationTitle('  你好   世界  ')).toBe('你好 世界')
    expect(buildConversationTitle('   ')).toBe('新对话')
    const long = '一'.repeat(40)
    expect(buildConversationTitle(long)).toBe(`${'一'.repeat(26)}…`)
  })
})
