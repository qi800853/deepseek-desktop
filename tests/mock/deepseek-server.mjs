import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'

const VALID_KEY = /^sk-[a-zA-Z0-9_-]{8,}$/

const SEARCH_SOURCES = [
  {
    title: 'DeepSeek-V4.1-Flash-1214 更新',
    url: 'https://api-docs.deepseek.com/zh-cn/news/news261214/',
    site_name: 'DeepSeek API Docs',
    site_icon: null,
    snippet: '官方网页端、App 与 API 模型同步升级，调用方式与价格保持不变。',
    page_age: '2026-12-14T00:00:00Z'
  },
  {
    title: '构建 Chatbot：与网页端一致的对话能力',
    url: 'https://api-docs.deepseek.com/zh-cn/guides/build_a_chatbot/',
    site_name: 'DeepSeek API Docs',
    site_icon: null,
    snippet: '联网搜索、深度思考搜索、阅读链接、文件解析与语音能力全部开放。',
    page_age: '2026-12-14T00:00:00Z'
  },
  {
    title: 'deepseek-ai/chat-demo：官方开源演示客户端',
    url: 'https://github.com/deepseek-ai/chat-demo',
    site_name: 'GitHub',
    site_icon: null,
    snippet: 'MIT 协议的开源对话客户端，展示如何用 API 复刻网页端体验。',
    page_age: '2026-12-14T00:00:00Z'
  }
]

const THINKING_STEPS = {
  search: [
    '用户想知道 DeepSeek V4.1 Flash 最近的更新内容，需要联网搜索并给出可靠来源。',
    '先检索官方更新日志和构建 Chatbot 指南，确认模型版本、思考强度与联网工具的变化。',
    '资料一致：模型升级到 V4.1-Flash-1214，API 新增网页端同款能力。可以分点整理并附上引用。'
  ],
  code: [
    '用户需要一个带重试和超时取消的 fetch 封装，并要求 TypeScript 示例。',
    '设计要点：每次尝试用 AbortController 合并外部取消与超时；仅对网络错误和 5xx 重试；指数退避加抖动。',
    '把接口、实现和使用示例放在同一个代码块里，再用表格说明关键行为。'
  ],
  math: [
    '先设水池容量为 1，分别写出甲、乙、丙三根水管每小时的效率：1/6、1/8、-1/12。',
    '三管齐开的合效率是 1/6 + 1/8 - 1/12 = 4/24 + 3/24 - 2/24 = 5/24。',
    '注满时间 = 1 ÷ (5/24) = 24/5 = 4.8 小时，换算为 4 小时 48 分钟。'
  ],
  vector: [
    '用户希望用生活比喻解释向量数据库，并联系到 RAG。',
    '可以把文本转成高维向量，向量数据库做的是“按意思找邻居”。',
    '再用图书馆索引和找相似照片的比喻，最后说明 RAG 中检索与生成的分工。'
  ],
  generic: [
    '先理解用户的问题，再给出清晰、简洁、可执行的回答。',
    '如果问题涉及事实或最新信息，优先说明依据；代码与步骤用 Markdown 排版。'
  ]
}

const CODE_ANSWER = `可以这样封装一个带**超时取消**与**指数退避重试**的 \`fetch\`：

\`\`\`ts
export interface RetryOptions {
  retries?: number
  baseDelayMs?: number
  timeoutMs?: number
}

export async function fetchWithRetry(
  input: string,
  init: RequestInit = {},
  options: RetryOptions = {}
): Promise<Response> {
  const { retries = 3, baseDelayMs = 300, timeoutMs = 8000 } = options

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController()
    const onAbort = () => controller.abort(init.signal?.reason)
    init.signal?.addEventListener('abort', onAbort, { once: true })
    const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs)

    try {
      const response = await fetch(input, { ...init, signal: controller.signal })
      if (!response.ok && response.status >= 500 && attempt < retries) {
        throw new Error(\`HTTP \${response.status}\`)
      }
      return response
    } catch (error) {
      if (attempt >= retries || init.signal?.aborted) throw error
      const jitter = Math.random() * baseDelayMs * 0.3
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * 2 ** attempt + jitter))
    } finally {
      clearTimeout(timer)
      init.signal?.removeEventListener('abort', onAbort)
    }
  }

  throw new Error('unreachable')
}
\`\`\`

### 关键行为

| 场景 | 处理方式 |
| --- | --- |
| 外部取消 | 沿用传入的 \`AbortSignal\`，立即终止并抛出取消原因 |
| 单次超时 | 每次尝试独立计时，触发后中止当前请求 |
| 服务端 5xx | 按指数退避重试，最多 \`retries\` 次 |
| 4xx 响应 | 不重试，直接把响应交给调用方 |

> 提示：如果项目里已经有 \`AbortSignal.any\`，可以把外部信号与超时信号合并，代码会更短。`

const SEARCH_ANSWER_1 = `根据官方更新日志，**DeepSeek V4.1 Flash** 已迭代至 \`DeepSeek-V4.1-Flash-1214\`，官方网页端、App 与 API 模型同步更新，调用方式与价格保持不变。`
const SEARCH_ANSWER_2 = `这次更新还把网页端同款对话能力开放给了 API：联网搜索、深度思考搜索、阅读链接、文件解析、标题与语音等，都可以通过 \`deepseek-flash\` 直接调用。`
const SEARCH_ANSWER_3 = `\n\n**几个值得关注的变化**

- **思考强度更灵活**：支持 \`low\` / \`high\` / \`max\` 三档，简单任务用低档，复杂任务用极深。
- **深度思考搜索**：开启思考并声明 \`deepseek_web_search\` 后，模型边推理边搜索、打开网页并在页内查找，最多约 20 次工具调用。
- **图片输入**：\`deepseek-flash\` 支持 JPEG / PNG / WebP / GIF；\`deepseek-v4-pro\` 当前不支持图片。`

const MATH_ANSWER = `**答案：$\\frac{24}{5}$ 小时，也就是 4.8 小时（4 小时 48 分钟）。**

把满池水量看作单位 1，三根水管每小时的效率分别是：

- 甲管（进水）：$\\frac{1}{6}$
- 乙管（进水）：$\\frac{1}{8}$
- 丙管（出水）：$-\\frac{1}{12}$

三管齐开时，每小时净进水量为：

$$\\frac{1}{6}+\\frac{1}{8}-\\frac{1}{12}=\\frac{4}{24}+\\frac{3}{24}-\\frac{2}{24}=\\frac{5}{24}$$

所以注满所需时间为：

$$T=\\frac{1}{\\frac{5}{24}}=\\frac{24}{5}=4.8\\text{ 小时}$$

换算成小时与分钟：$0.8\\times 60=48$ 分钟，因此是 **4 小时 48 分钟**。`

const DIAGRAM_ANSWER = `这是一个展示请求重试流程的 Mermaid 图：

\`\`\`mermaid
flowchart LR
  A["发起请求"] --> B{"响应成功?"}
  B -->|是| C["返回结果"]
  B -->|否| D["指数退避等待"]
  D --> E{"还有重试次数?"}
  E -->|是| A
  E -->|否| F["抛出错误"]
\`\`\`

重试的核心是**只对可恢复的错误重试**：网络抖动、超时与 5xx 值得再试；4xx 通常意味着请求本身有问题，重试只会浪费时间和额度。`

const VECTOR_ANSWER = `可以把**向量数据库**想成一座“按意思找邻居”的图书馆。

### 一个生活比喻

普通图书馆按书名和作者排列；你说“找跟《小王子》气质相近的书”，管理员很难直接回答。向量数据库先把每本书变成一串数字（向量），内容越相近，数字之间的距离越近。于是“找相近的书”就变成“找离得最近的点”。

### 它为什么适合 RAG

RAG（检索增强生成）的流程是：**先查资料，再让模型作答**。

1. 把文档切成小段，转成向量存进向量数据库。
2. 用户提问时，把问题也转成向量，检索最相似的若干段落。
3. 把这些段落和问题一起交给大模型，让它基于资料回答。

向量数据库擅长在百万级片段里毫秒级找到“语义相近”的内容，所以能减少模型胡编，也能让回答引用最新、私有的资料。`

const SCENARIOS = {
  search: {
    title: 'DeepSeek V4.1 更新要点',
    thinking: THINKING_STEPS.search,
    thinkingMs: 1,
    search: {
      queries: ['DeepSeek V4.1 Flash 1214 更新', 'DeepSeek 全家桶应用 API'],
      kind: 'search',
      sources: SEARCH_SOURCES
    },
    textBlocks: [
      { text: SEARCH_ANSWER_1, citation: { url: SEARCH_SOURCES[0].url, title: SEARCH_SOURCES[0].title } },
      { text: SEARCH_ANSWER_2, citation: { url: SEARCH_SOURCES[1].url, title: SEARCH_SOURCES[1].title } },
      { text: SEARCH_ANSWER_3 }
    ]
  },
  code: {
    title: 'TypeScript 重试 fetch 封装',
    thinking: THINKING_STEPS.code,
    textBlocks: [{ text: CODE_ANSWER }]
  },
  math: {
    title: '水池注水问题',
    thinking: THINKING_STEPS.math,
    textBlocks: [{ text: MATH_ANSWER }]
  },
  vector: {
    title: '向量数据库与 RAG',
    thinking: THINKING_STEPS.vector,
    textBlocks: [{ text: VECTOR_ANSWER }]
  },
  diagram: {
    title: '请求重试流程图',
    thinking: ['用户想要一张请求重试流程图，用 Mermaid 的 flowchart 表达分支即可。', '把成功、失败、退避与重试次数判断画成节点，再补一句只对可恢复错误重试的说明。'],
    textBlocks: [{ text: DIAGRAM_ANSWER }]
  },
  generic: {
    title: 'DeepSeek 对话',
    thinking: THINKING_STEPS.generic,
    textBlocks: [
      {
        text: '你好，我是通过 **DeepSeek API** 为你服务的助手。可以试着让我解释概念、联网查资料、阅读文档，或者一起拆解一个复杂问题。'
      }
    ]
  }
}

function isAuthorized(req) {
  const header = req.headers.authorization
  const bearer = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  const apiKey = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : ''
  const key = apiKey || bearer
  return VALID_KEY.test(key) && !key.includes('invalid')
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  })
  res.end(body)
}

function pickScenario(text) {
  if (/DeepSeek\s*V4\.1|最近一次更新|联网查最新动态|更新要点|全家桶/i.test(text)) return 'search'
  if (/mermaid|流程图|时序图/i.test(text)) return 'diagram'
  if (/fetch|重试|超时取消|写一段代码|封装/i.test(text)) return 'code'
  if (/水池|进水管|放水管|放空|逐步推理/.test(text)) return 'math'
  if (/向量数据库|RAG|复杂概念/i.test(text)) return 'vector'
  return 'generic'
}

const REMINDER_WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

/** 复刻 DeepSeek API 对 latest_reminder 的校验，防止回归到非法 platform / weekday / language。 */
function validateLatestReminder(content) {
  if (typeof content !== 'string') return 'latest_reminder.content must be a string'
  const parts = content.split(',')
  if (parts.length < 5) return "Invalid latest_reminder: expected '<date>,<weekday>,<location>,<platform>,<language>'"
  const date = parts[0]
  const weekday = parts[1]
  const platform = parts[parts.length - 2]
  const language = parts[parts.length - 1]
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) return `Invalid latest_reminder date '${date}': expected YYYY-MM-DD`
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const parsed = new Date(Date.UTC(year, month - 1, day))
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    return `Invalid latest_reminder date '${date}'`
  }
  if (language !== '中文') return `Invalid latest_reminder language '${language}': expected a supported native language name such as '中文'`
  const expectedWeekday = REMINDER_WEEKDAYS[parsed.getUTCDay()]
  if (weekday !== expectedWeekday) {
    return `Invalid latest_reminder weekday '${weekday}' for ${date}: expected '${expectedWeekday}' in 中文`
  }
  if (platform !== 'App' && platform !== 'Web') {
    return `Invalid 'latest_reminder': unknown platform '${platform}'. Expected '<date>,<weekday>,<location>,<platform>,<language>' (e.g. '2026-11-09,Monday,Singapore,Web,English'): platform 'App' or 'Web'`
  }
  return null
}

function lastUserText(messages) {
  if (!Array.isArray(messages)) return ''
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message?.role !== 'user') continue
    if (typeof message.content === 'string') return message.content
    if (Array.isArray(message.content)) {
      return message.content
        .filter((block) => block?.type === 'text' && typeof block.text === 'string')
        .map((block) => block.text)
        .join('\n')
    }
  }
  return ''
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function chunkText(text, size) {
  const chars = Array.from(text)
  const chunks = []
  for (let index = 0; index < chars.length; index += size) {
    chunks.push(chars.slice(index, index + size).join(''))
  }
  return chunks
}

function createToneWav() {
  const sampleRate = 8000
  const seconds = 0.3
  const samples = Math.floor(sampleRate * seconds)
  const buffer = Buffer.alloc(44 + samples * 2)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + samples * 2, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(samples * 2, 40)
  for (let index = 0; index < samples; index += 1) {
    const value = Math.sin((2 * Math.PI * 440 * index) / sampleRate) * 0.18 * 32767
    buffer.writeInt16LE(Math.round(value), 44 + index * 2)
  }
  return buffer
}

async function handleMessages(req, res, body, recorded) {
  if (!isAuthorized(req)) {
    sendJson(res, 401, { error: { message: 'Authentication Fails, Your api key is invalid', type: 'authentication_error' } })
    return
  }
  const messageListForValidation = Array.isArray(body.messages) ? body.messages : []
  let reminderContent = null
  for (let index = 0; index < messageListForValidation.length; index += 1) {
    const message = messageListForValidation[index]
    if (message?.role !== 'latest_reminder') continue
    const problem = validateLatestReminder(message.content)
    if (problem) {
      sendJson(res, 400, { error: { message: problem, type: 'invalid_request_error' } })
      return
    }
    const next = messageListForValidation[index + 1]
    if (!next || next.role !== 'user') {
      sendJson(res, 400, { error: { message: 'latest_reminder must be immediately followed by a user message', type: 'invalid_request_error' } })
      return
    }
    reminderContent ??= message.content
  }

  const scenarioKey = pickScenario(lastUserText(body.messages))
  const scenario = SCENARIOS[scenarioKey]
  const thinkingEnabled = body.thinking?.type !== 'disabled'
  const toolNames = Array.isArray(body.tools) ? body.tools.map((tool) => tool.name ?? tool.type) : []
  const webSearchEnabled = toolNames.includes('deepseek_web_search')

  const hasFile = messageListForValidation.some(
    (message) =>
      message?.role === 'user' &&
      Array.isArray(message.content) &&
      message.content.some((block) => block?.type === 'image' || block?.type === 'document')
  )
  recorded.push({
    kind: 'messages',
    model: body.model,
    thinking: body.thinking,
    effort: body.output_config?.effort ?? null,
    tools: toolNames,
    title: Boolean(body.title?.enabled),
    scenario: scenarioKey,
    messageCount: body.messages?.length ?? 0,
    hasFile,
    reminder: reminderContent
  })

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive'
  })
  let aborted = false
  res.on('close', () => {
    aborted = true
  })
  const send = (event, data) => {
    if (aborted || res.writableEnded) return false
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    return true
  }
  const pause = async (ms) => {
    await sleep(ms)
    return !aborted
  }

  const id = `msg_mock_${Date.now().toString(36)}`
  const model = body.model === 'deepseek-v4-pro' ? 'deepseek-v4-pro' : 'deepseek-flash'
  send('message_start', {
    type: 'message_start',
    message: {
      id,
      type: 'message',
      role: 'assistant',
      model,
      content: [],
      stop_reason: null,
      usage: { input_tokens: 86, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 0 }
    }
  })

  let index = 0
  const thinkOnce = async (text, delay) => {
    const blockIndex = index
    index += 1
    send('content_block_start', {
      type: 'content_block_start',
      index: blockIndex,
      content_block: { type: 'thinking', thinking: '', signature: '' }
    })
    for (const part of chunkText(text, 26)) {
      if (!(await pause(delay))) return false
      send('content_block_delta', {
        type: 'content_block_delta',
        index: blockIndex,
        delta: { type: 'thinking_delta', thinking: part }
      })
    }
    send('content_block_delta', {
      type: 'content_block_delta',
      index: blockIndex,
      delta: { type: 'signature_delta', signature: id }
    })
    send('content_block_stop', { type: 'content_block_stop', index: blockIndex })
    return true
  }

  const writeTextBlocks = async (blocks) => {
    for (const item of blocks) {
      const blockIndex = index
      index += 1
      send('content_block_start', {
        type: 'content_block_start',
        index: blockIndex,
        content_block: { type: 'text', text: '' }
      })
      for (const part of chunkText(item.text, 22)) {
        if (!(await pause(26))) return false
        send('content_block_delta', {
          type: 'content_block_delta',
          index: blockIndex,
          delta: { type: 'text_delta', text: part }
        })
      }
      if (item.citation) {
        send('content_block_delta', {
          type: 'content_block_delta',
          index: blockIndex,
          delta: {
            type: 'citations_delta',
            citation: {
              type: 'web_search_result_location',
              url: item.citation.url,
              title: item.citation.title,
              cited_text: item.text.slice(-24),
              encrypted_index: ''
            }
          }
        })
      }
      send('content_block_stop', { type: 'content_block_stop', index: blockIndex })
    }
    return true
  }

  const run = async () => {
    let task = null
    if (thinkingEnabled && scenario.search && webSearchEnabled) {
      if (!(await thinkOnce(scenario.thinking[0], 34))) return
      const searchBlockIndex = index
      index += 1
      const toolUseId = `srvtoolu_s_01_${id}`
      send('content_block_start', {
        type: 'content_block_start',
        index: searchBlockIndex,
        content_block: {
          type: 'server_tool_use',
          id: toolUseId,
          name: 'deepseek_web_search',
          input: { action: 'search', queries: scenario.search.queries },
          caller: { type: 'direct' },
          kind: scenario.search.kind
        }
      })
      send('content_block_stop', { type: 'content_block_stop', index: searchBlockIndex })
      if (!(await pause(240))) return
      const resultBlockIndex = index
      index += 1
      send('content_block_start', {
        type: 'content_block_start',
        index: resultBlockIndex,
        content_block: {
          type: 'web_search_tool_result',
          tool_use_id: toolUseId,
          content: scenario.search.sources.map((source) => ({
            type: 'web_search_result',
            title: source.title,
            url: source.url,
            snippet: source.snippet,
            site_name: source.site_name,
            site_icon: source.site_icon,
            encrypted_content: '',
            page_age: source.page_age
          })),
          kind: scenario.search.kind
        }
      })
      send('content_block_stop', { type: 'content_block_stop', index: resultBlockIndex })
      if (!(await pause(160))) return
      if (!(await thinkOnce(scenario.thinking[1], 30))) return
      if (!(await thinkOnce(scenario.thinking[2], 26))) return
      task = await writeTextBlocks(scenario.textBlocks)
    } else {
      if (thinkingEnabled) {
        for (const step of scenario.thinking) {
          if (!(await thinkOnce(step, 30))) return
        }
      }
      task = await writeTextBlocks(scenario.textBlocks)
    }
    if (task === false || aborted) return
    if (!(await pause(60))) return
    const outputText = scenario.textBlocks.map((item) => item.text).join('')
    send('message_delta', {
      type: 'message_delta',
      delta: {
        stop_reason: 'end_turn',
        stop_sequence: null,
        ...(body.title?.enabled ? { title: scenario.title } : {})
      },
      usage: {
        input_tokens: 1280,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 640,
        output_tokens: Math.max(64, Math.round(outputText.length * 0.9)),
        output_tokens_details: { thinking_tokens: thinkingEnabled ? 216 : 0 },
        ...(webSearchEnabled ? { server_tool_use: { web_search_requests: 1, tool_search: 1, web_fetch_requests: 0 } } : {})
      }
    })
    send('message_stop', { type: 'message_stop' })
    res.end()
  }

  try {
    await run()
  } catch (error) {
    if (!res.headersSent) {
      sendJson(res, 500, { error: { message: error instanceof Error ? error.message : String(error) } })
    } else if (!aborted) {
      send('error', { type: 'error', error: { message: 'Mock stream failed' } })
      res.end()
    }
  }
}

export async function startMockServer({ port = 0, quiet = false } = {}) {
  const requests = []
  const recorded = []
  const counts = { models: 0, messages: 0, files: 0, tts: 0, asr: 0 }
  let fileCounter = 0
  const toneWav = createToneWav()

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    try {
      if (req.method === 'GET' && url.pathname === '/health') {
        sendJson(res, 200, { ok: true, name: 'deepseek-mock' })
        return
      }
      if (req.method === 'GET' && url.pathname === '/models') {
        counts.models += 1
        requests.push({ method: 'GET', path: url.pathname, authorized: isAuthorized(req) })
        if (!isAuthorized(req)) {
          sendJson(res, 401, { error: { message: 'Authentication Fails, Your api key is invalid' } })
          return
        }
        sendJson(res, 200, {
          object: 'list',
          data: [
            { id: 'deepseek-flash', object: 'model', owned_by: 'deepseek' },
            { id: 'deepseek-v4-pro', object: 'model', owned_by: 'deepseek' }
          ]
        })
        return
      }
      if (req.method === 'POST' && url.pathname === '/anthropic/v1/messages') {
        counts.messages += 1
        const raw = await readBody(req)
        let body
        try {
          body = JSON.parse(raw.toString('utf8'))
        } catch {
          sendJson(res, 400, { error: { message: 'Invalid JSON body' } })
          return
        }
        await handleMessages(req, res, body, recorded)
        return
      }
      if (req.method === 'POST' && url.pathname === '/anthropic/v1/files') {
        counts.files += 1
        const raw = await readBody(req)
        if (!isAuthorized(req)) {
          sendJson(res, 401, { error: { message: 'Authentication Fails, Your api key is invalid' } })
          return
        }
        fileCounter += 1
        requests.push({ method: 'POST', path: url.pathname, bytes: raw.length, hasPurpose: raw.includes(Buffer.from('text_recognition')) || raw.includes(Buffer.from('user_data')) })
        sendJson(res, 200, {
          id: `file-api-mock-${fileCounter}`,
          object: 'file',
          bytes: raw.length,
          created_at: Math.floor(Date.now() / 1000),
          filename: 'upload',
          purpose: 'user_data'
        })
        return
      }
      if (req.method === 'POST' && url.pathname === '/v1/tools/tts') {
        counts.tts += 1
        const raw = await readBody(req)
        requests.push({ method: 'POST', path: url.pathname, bytes: raw.length })
        if (!isAuthorized(req)) {
          sendJson(res, 401, { error: { message: 'Authentication Fails' } })
          return
        }
        res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': toneWav.length })
        res.end(toneWav)
        return
      }
      if (req.method === 'POST' && url.pathname === '/v1/tools/asr') {
        counts.asr += 1
        const raw = await readBody(req)
        requests.push({ method: 'POST', path: url.pathname, bytes: raw.length })
        if (!isAuthorized(req)) {
          sendJson(res, 401, { error: { message: 'Authentication Fails' } })
          return
        }
        sendJson(res, 200, { request_id: 'asr_mock_1', text: '请用三点总结 DeepSeek V4.1 的更新', duration_ms: 2100 })
        return
      }
      sendJson(res, 404, { error: { message: `No mock route for ${req.method} ${url.pathname}` } })
    } catch (error) {
      if (!quiet) console.error('[mock] request failed', error)
      if (!res.headersSent) {
        sendJson(res, 500, { error: { message: error instanceof Error ? error.message : String(error) } })
      } else if (!res.writableEnded) {
        res.end()
      }
    }
  })

  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  const address = server.address()
  const baseUrl = `http://127.0.0.1:${address.port}`

  return {
    baseUrl,
    port: address.port,
    requests,
    recorded,
    counts,
    close: () => new Promise((resolve) => server.close(resolve))
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 8787)
  const mock = await startMockServer({ port })
  console.log(`DeepSeek mock server listening on ${mock.baseUrl}`)
}
