import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const renderer = resolve(root, 'src/renderer')
const layers = [resolve(renderer, 'pages'), resolve(renderer, 'components/patterns')]

const BANNED_CONTROLS = /<(button|input|select|textarea|table|dialog)(?=[\s>/])/g
const RAW_COLOR = /(?:#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\()/g
const PALETTE_CLASS =
  /\b(?:bg|text|border|ring|from|via|to|fill|stroke|shadow|outline|decoration|divide|placeholder|accent|caret)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)(?:-\d{2,3})?(?:\/\d+)?\b/g
const BYPASS_UI_IMPORT = /from\s+['"](?:@\/components\/ui\/|(?:\.\.?\/)+.*?\/ui\/)[^'"]*['"]/g
const RADIX_IMPORT = /from\s+['"]@radix-ui\/[^'"]+['"]/g
const CSS_IMPORT = /import\s+['"][^'"]+\.css['"]/g

function walk(dir) {
  const files = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      files.push(...walk(full))
    } else {
      files.push(full)
    }
  }
  return files
}

const violations = []
const scanned = []

for (const layer of layers) {
  for (const file of walk(layer)) {
    const rel = relative(root, file).replaceAll('\\', '/')
    if (file.endsWith('.css')) {
      violations.push(`${rel}: 页面/复合组件层不允许私有 CSS 文件，请使用 token 与组件变体`)
      continue
    }
    if (!/\.(tsx?|jsx?)$/.test(file)) {
      continue
    }
    scanned.push(rel)
    const source = readFileSync(file, 'utf8')
    const lines = source.split(/\r?\n/)
    const check = (regex, message) => {
      regex.lastIndex = 0
      for (let index = 0; index < lines.length; index += 1) {
        regex.lastIndex = 0
        if (regex.test(lines[index])) {
          violations.push(`${rel}:${index + 1}: ${message} → ${lines[index].trim().slice(0, 110)}`)
        }
      }
    }
    check(BANNED_CONTROLS, '禁止裸原生控件，请改用 @/components/ui 导出的组件')
    check(RAW_COLOR, '禁止裸色值，请使用 tokens.css 的语义 token')
    check(PALETTE_CLASS, '禁止非语义调色板类，请改用 bg-primary / text-muted 等语义类')
    check(BYPASS_UI_IMPORT, '禁止绕过 @/components/ui 入口直接导入内部文件')
    check(RADIX_IMPORT, '禁止在页面/复合组件层直接导入 @radix-ui/*')
    check(CSS_IMPORT, '禁止在页面/复合组件层导入 CSS 文件')
  }
}

if (violations.length > 0) {
  console.error(`UI 边界检查失败：${violations.length} 处违规`)
  for (const violation of violations) {
    console.error(`  - ${violation}`)
  }
  process.exit(1)
}

console.log(`UI 边界检查通过：扫描 ${scanned.length} 个页面/复合组件文件，无违规。`)
