import * as React from 'react'

interface MermaidDiagramProps {
  code: string
}

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

export function MermaidDiagram({ code }: MermaidDiagramProps) {
  const [svg, setSvg] = React.useState('')
  const [error, setError] = React.useState('')
  const reactId = React.useId()
  const renderId = `mermaid-${reactId.replace(/[^a-zA-Z0-9]/g, '')}`

  React.useEffect(() => {
    let cancelled = false
    setSvg('')
    setError('')
    const timer = window.setTimeout(async () => {
      try {
        const module = await import('mermaid')
        const mermaid = module.default
        const dark = document.documentElement.classList.contains('dark')
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          fontFamily: '"Manrope Variable", "Microsoft YaHei UI", sans-serif',
          themeVariables: {
            darkMode: dark,
            background: token('--surface'),
            mainBkg: token('--panel'),
            primaryColor: token('--panel'),
            primaryTextColor: token('--fg'),
            primaryBorderColor: token('--border-strong'),
            secondaryColor: token('--primary-soft'),
            tertiaryColor: token('--panel'),
            lineColor: token('--muted'),
            textColor: token('--fg-soft'),
            edgeLabelBackground: token('--surface'),
            clusterBkg: token('--panel'),
            clusterBorder: token('--border'),
            fontSize: '14px'
          }
        })
        const result = await mermaid.render(renderId, code)
        if (!cancelled) {
          setSvg(result.svg)
        }
      } catch (renderError) {
        if (!cancelled) {
          setError(renderError instanceof Error ? renderError.message : '图表语法有误，无法渲染。')
        }
      }
    }, 60)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [code, renderId])

  if (error) {
    return <div className="mermaid-error">Mermaid 图表渲染失败：{error}</div>
  }
  if (!svg) {
    return <div className="mermaid-loading">正在渲染 Mermaid 图表…</div>
  }
  return <div className="mermaid-body" dangerouslySetInnerHTML={{ __html: svg }} />
}
