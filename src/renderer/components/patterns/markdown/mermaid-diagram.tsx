import * as React from 'react'

interface MermaidDiagramProps {
  code: string
}

interface MermaidColors {
  surface: string
  panel: string
  panelStrong: string
  border: string
  borderStrong: string
  fg: string
  fgSoft: string
  primarySoft: string
}

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/** Mermaid v13 不再接受 themeCSS 配置，渲染后把语义 token 作为 style 注入原始 SVG 字符串（保留 foreignObject）。 */
function applyTheme(svg: string, colors: MermaidColors): string {
  const css = [
    'svg { font-family: "Manrope Variable", "Microsoft YaHei UI", sans-serif; }',
    `.nodeLabel, .nodeLabel p, .nodeLabel span, .label, .cluster-label, text, tspan { fill: ${colors.fg} !important; color: ${colors.fg} !important; font-size: 15px !important; font-weight: 500 !important; }`,
    `.edgeLabel, .edgeLabel p, .edgeLabel span { fill: ${colors.fgSoft} !important; color: ${colors.fgSoft} !important; font-size: 14px !important; }`,
    `.edgeLabel, .labelBkg { color: ${colors.fgSoft} !important; background-color: ${colors.panelStrong} !important; }`,
    `.edgeLabel rect, .labelBkg, .labelBkg rect { fill: ${colors.panelStrong} !important; background-color: ${colors.panelStrong} !important; }`,
    `.flowchart-link, .edgePath path, path.flowchart-link { stroke: ${colors.borderStrong} !important; stroke-width: 1.6px !important; }`,
    `.marker, marker path { fill: ${colors.borderStrong} !important; stroke: ${colors.borderStrong} !important; }`,
    `.node rect, .node polygon, .node circle, .node ellipse, .node path, .basic.label-container { fill: ${colors.panelStrong} !important; stroke: ${colors.borderStrong} !important; }`
  ].join('\n')
  return svg.replace(/<svg\b[^>]*>/, (open) => `${open}<style type="text/css">${css}</style>`)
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
        const colors: MermaidColors = {
          surface: token('--surface'),
          panel: token('--panel'),
          panelStrong: token('--panel-strong'),
          border: token('--border'),
          borderStrong: token('--border-strong'),
          fg: token('--fg'),
          fgSoft: token('--fg-soft'),
          primarySoft: token('--primary-soft')
        }
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          fontFamily: '"Manrope Variable", "Microsoft YaHei UI", sans-serif',
          flowchart: {
            useMaxWidth: true,
            nodeSpacing: 26,
            rankSpacing: 34,
            padding: 10,
            curve: 'basis'
          },
          themeVariables: {
            darkMode: dark,
            background: colors.surface,
            mainBkg: colors.panelStrong,
            primaryColor: colors.panelStrong,
            primaryTextColor: colors.fg,
            primaryBorderColor: colors.borderStrong,
            secondaryColor: colors.primarySoft,
            tertiaryColor: colors.panel,
            lineColor: colors.borderStrong,
            textColor: colors.fg,
            edgeLabelBackground: colors.panelStrong,
            clusterBkg: colors.panel,
            clusterBorder: colors.border,
            fontSize: '14px'
          }
        })
        const result = await mermaid.render(renderId, code)
        if (!cancelled) {
          setSvg(applyTheme(result.svg, colors))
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
