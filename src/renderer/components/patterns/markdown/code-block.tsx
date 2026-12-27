import * as React from 'react'
import { Check, Copy, Workflow } from 'lucide-react'
import { Button } from '@/components/ui'
import { MermaidDiagram } from './mermaid-diagram'

interface CodeBlockProps {
  language: string
  raw: string
  children?: React.ReactNode
}

export function CodeBlock({ language, raw, children }: CodeBlockProps) {
  const [copied, setCopied] = React.useState(false)
  const normalized = language.toLowerCase()
  const isMermaid = normalized === 'mermaid'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(raw)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // 剪贴板不可用时静默忽略
    }
  }

  return (
    <div className={isMermaid ? 'mermaid-card' : 'code-block'} data-language={normalized || 'text'}>
      <div className="code-block-header">
        <span className="code-block-lang inline-flex items-center gap-1.5">
          {isMermaid ? <Workflow className="size-3.5" aria-hidden="true" /> : null}
          {isMermaid ? 'Mermaid' : normalized || 'text'}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={copy}
          aria-label={copied ? '已复制代码' : '复制代码'}
          title={copied ? '已复制' : '复制代码'}
          className={isMermaid ? 'size-7' : 'size-7 text-code-muted hover:bg-code-bg-soft hover:text-code-fg'}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </Button>
      </div>
      {isMermaid ? (
        <MermaidDiagram code={raw} />
      ) : (
        <pre>
          <code className={normalized ? `language-${normalized}` : undefined}>{children ?? raw}</code>
        </pre>
      )}
    </div>
  )
}
