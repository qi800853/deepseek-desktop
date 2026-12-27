export interface SseMessage {
  event: string
  data: string
}

function parseBlock(raw: string): SseMessage | null {
  let event = 'message'
  const dataLines: string[] = []
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.startsWith(':')) {
      continue
    }
    const colon = line.indexOf(':')
    const field = colon === -1 ? line : line.slice(0, colon)
    let value = colon === -1 ? '' : line.slice(colon + 1)
    if (value.startsWith(' ')) {
      value = value.slice(1)
    }
    if (field === 'event') {
      event = value
    } else if (field === 'data') {
      dataLines.push(value)
    }
  }
  if (dataLines.length === 0) {
    return null
  }
  return { event, data: dataLines.join('\n') }
}

/** 增量解析 SSE 文本块；兼容 \n\n 与 \r\n\r\n 分隔，忽略注释与空行。 */
export class SseParser {
  private buffer = ''

  feed(chunk: string): SseMessage[] {
    this.buffer += chunk
    const messages: SseMessage[] = []
    const separator = /\r?\n\r?\n/
    for (;;) {
      const match = separator.exec(this.buffer)
      if (!match || match.index === undefined) {
        break
      }
      const raw = this.buffer.slice(0, match.index)
      this.buffer = this.buffer.slice(match.index + match[0].length)
      const message = parseBlock(raw)
      if (message) {
        messages.push(message)
      }
    }
    return messages
  }

  flush(): SseMessage[] {
    const raw = this.buffer.trim()
    this.buffer = ''
    const message = raw ? parseBlock(raw) : null
    return message ? [message] : []
  }
}
