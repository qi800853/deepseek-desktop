import * as React from 'react'
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import rehypeHighlight from 'rehype-highlight'
import type { ReplySource } from '@shared/chat'
import { cn } from '@/lib/utils'
import { CodeBlock } from './code-block'

interface MarkdownProps {
  content: string
  sources?: ReplySource[]
  variant?: 'answer' | 'thinking'
  className?: string
  onOpenExternal?: (url: string) => void
}

function extractText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node)
  }
  if (Array.isArray(node)) {
    return node.map(extractText).join('')
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children)
  }
  return ''
}

export function Markdown({ content, sources, variant = 'answer', className, onOpenExternal }: MarkdownProps) {
  const open = React.useCallback(
    (url: string) => {
      if (onOpenExternal) {
        onOpenExternal(url)
      } else {
        void window.deepseekDesktop.openExternal(url)
      }
    },
    [onOpenExternal]
  )

  const components = React.useMemo(
    () => ({
      a({ href, children, ...props }: React.ComponentProps<'a'>) {
        if (href?.startsWith('citation://')) {
          const index = Number(href.replace('citation://', ''))
          const source = sources?.find((item) => item.index === index)
          if (!source) {
            return <span>{children}</span>
          }
          return (
            <a
              href={source.url}
              className="citation-badge"
              title={source.title}
              aria-label={`引用来源 ${index}：${source.title}`}
              onClick={(event) => {
                event.preventDefault()
                open(source.url)
              }}
            >
              {index}
            </a>
          )
        }
        return (
          <a
            href={href}
            {...props}
            onClick={(event) => {
              event.preventDefault()
              if (href) open(href)
            }}
          >
            {children}
          </a>
        )
      },
      pre({ children }: React.ComponentProps<'pre'>) {
        if (!React.isValidElement<{ className?: string; children?: React.ReactNode }>(children)) {
          return <pre>{children}</pre>
        }
        const classNameValue = children.props.className ?? ''
        const language = /language-([\w+-]+)/.exec(classNameValue)?.[1] ?? ''
        const raw = extractText(children.props.children).replace(/\n$/, '')
        return (
          <CodeBlock language={language} raw={raw}>
            {children.props.children}
          </CodeBlock>
        )
      }
    }),
    [open, sources]
  )

  return (
    <div className={cn(variant === 'thinking' ? 'prose-thinking' : 'prose-chat', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, [rehypeHighlight, { ignoreMissing: true, detect: false }]]}
        urlTransform={(url) => (url.startsWith('citation://') ? url : defaultUrlTransform(url))}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
