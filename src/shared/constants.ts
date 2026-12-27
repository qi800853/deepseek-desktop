export const APP_NAME = 'DeepSeek Desktop'
export const APP_TAGLINE = '把 DeepSeek 放进你的桌面'
export const REPO_URL = 'https://github.com/qi800853/deepseek-desktop'
export const RELEASES_URL = `${REPO_URL}/releases`
export const ISSUES_URL = `${REPO_URL}/issues`
export const AUTHOR = '清欢'
export const API_KEY_URL = 'https://platform.deepseek.com/api_keys'
export const TOP_UP_URL = 'https://platform.deepseek.com/top_up'
export const DEFAULT_API_ORIGIN = 'https://api.deepseek.com'

export const MODELS = [
  {
    id: 'deepseek-flash',
    name: 'DeepSeek V4.1 Flash',
    shortName: 'Flash',
    description: '响应快、成本低，支持图片理解；联网搜索与日常对话首选。',
    badge: '推荐',
    supportsVision: true
  },
  {
    id: 'deepseek-v4-pro',
    name: 'DeepSeek V4 Pro',
    shortName: 'Pro',
    description: '旗舰模型，适合复杂推理与长链路任务；当前不支持图片输入。',
    badge: '旗舰',
    supportsVision: false
  }
] as const

export type ChatModel = (typeof MODELS)[number]['id']

export const THINKING_OPTIONS = [
  { value: 'off', label: '关闭', shortLabel: '不思考', description: '直接回答，速度最快', menuHint: '关闭思考模式' },
  { value: 'low', label: '低', shortLabel: '低', description: '轻量推理，适合简单问题', menuHint: '更快，适合事实与改写' },
  { value: 'high', label: '高', shortLabel: '高', description: '默认强度，日常任务均衡', menuHint: '均衡，官方默认强度' },
  { value: 'max', label: '极深', shortLabel: '极深', description: '深度推理，难题与多步任务', menuHint: '更慢，适合复杂推理与搜索' }
] as const

export type ThinkingEffort = (typeof THINKING_OPTIONS)[number]['value']
export type ThinkingOption = (typeof THINKING_OPTIONS)[number]

export const THEME_OPTIONS = [
  { value: 'system', label: '跟随系统', description: '随系统深浅色自动切换' },
  { value: 'dark', label: '深海暗色', description: '深海蓝底与极光微光' },
  { value: 'light', label: '浅色', description: '雾白底与 DeepSeek 蓝' }
] as const

export type ThemePreference = (typeof THEME_OPTIONS)[number]['value']
export type ResolvedTheme = 'dark' | 'light'

export const VOICES = [
  { id: 'stella', label: '海星', description: '女声 · 清晰自然' },
  { id: 'tide', label: '暗潮', description: '男声 · 沉稳' }
] as const

export type VoiceId = (typeof VOICES)[number]['id']

export const SUGGESTIONS = [
  {
    title: '解释一个复杂概念',
    prompt: '用生活里的比喻解释「向量数据库」，并说明它为什么适合做 RAG。',
    icon: 'sparkles'
  },
  {
    title: '联网查最新动态',
    prompt: '搜索 DeepSeek V4.1 Flash 最近一次更新的主要内容，列出关键变化并附上来源。',
    icon: 'globe'
  },
  {
    title: '拆解一道难题',
    prompt: '一个水池有两个进水管和一个出水管，单独开甲管 6 小时注满，乙管 8 小时注满，丙管 12 小时放空。三管齐开，几小时注满？请逐步推理。',
    icon: 'brain'
  },
  {
    title: '帮我写一段代码',
    prompt: '用 TypeScript 写一个带重试和超时取消的 fetch 封装，并附上使用示例。',
    icon: 'code'
  }
] as const

export function getModel(id: string) {
  return MODELS.find((model) => model.id === id) ?? MODELS[0]
}

export function getThinkingOption(value: ThinkingEffort): ThinkingOption {
  return THINKING_OPTIONS.find((option) => option.value === value) ?? THINKING_OPTIONS[2]
}

export function getVoice(id: string) {
  return VOICES.find((voice) => voice.id === id) ?? VOICES[0]
}
