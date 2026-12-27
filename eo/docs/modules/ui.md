# 模块：界面系统

## 怎么工作
- Token：`src/renderer/styles/tokens.css` 定义 `:root`（浅色）与 `:root.dark`（深海暗色）两套 CSS 变量，`@theme inline` 映射为 Tailwind 语义类；`DESIGN.md` 记录数值与理由。主题预览使用不随主题变化的固定 `--preview-*` token。
- 四层：`styles/tokens.css`（token）→ `components/ui/`（Button、Input、Textarea、Badge、Switch、SegmentedControl、Tooltip、Dialog、AlertDialog、DropdownMenu、Tabs、ScrollArea、Separator、Spinner、FileInput、LogoMark，统一入口 `index.ts`）→ `components/patterns/`（markdown/、sidebar、chat-header、welcome-view、message-list、user-message、assistant-message、thinking-card、tool-step-card、composer、settings-dialog、onboarding-frame、theme-preview、brand、toaster，统一入口 `index.ts`）→ `pages/`（`OnboardingPage`、`ChatPage`、`DesignSystemPage`）。
- 主题：`useResolvedTheme(settings.theme)` 根据 `system | dark | light` 计算实际主题，切换 `html.dark` 与 `data-theme`，并通知主进程更新标题栏覆盖层。
- 启动：`App.tsx` 调 `appStore.init()`；`#/design-system` 直接渲染组件预览页；未完成向导显示 `OnboardingPage`；完成后显示 `ChatPage`。
- 首次向导：`OnboardingFrame` 提供极光背景、品牌区与步骤条；第 1 步说明，第 2 步填 Key（`setApiKey` 校验后进入下一步），第 3 步选默认模型、思考强度、联网搜索与主题，最后 `completeOnboarding` 写 `onboarded: true`。
- 对话页：`ChatPage` 订阅 `chat:event` 并编排 `Sidebar`、`ChatHeader`、`WelcomeView` / `MessageList`、`Composer`、`SettingsDialog`、`Toaster`。`Composer` 负责草稿、附件预处理与上传、录音、模型 / 思考 / 联网选择；`AssistantMessage` 把连续思考块合并成一张 `ThinkingCard`，搜索 / 阅读调用配对成 `ToolStepCard`，正文由 `Markdown` 渲染（GFM、KaTeX、rehype-highlight、Mermaid 动态加载）。
- 预览页：`#/design-system` 在亮 / 暗主题下展示第 1 层组件与主要变体，仅用于组件自检，不作为业务页面验收。
- Mermaid v13 不再支持 `themeCSS` 配置：`MermaidDiagram` 在 `mermaid.render()` 后把当前主题 token 作为 `<style>` 字符串注入原始 SVG（不重序列化，保留 foreignObject 标签），并收紧节点 / 连线间距，保证暗色下标签清晰。

## 为什么这样
- 深海暗色 + 浅色、默认跟随系统（D3 / DESIGN.md）：满足用户选定的「深海暗色为主，也要支持浅色切换」；浅色沿用 DeepSeek 蓝白气质。
- 用 Radix 原语 + Tailwind + CVA 自建原子层（D3）：比整套成品 UI 库更容易做出原创的极光层次，也避免把业务样式绑死在第三方主题上。
- 页面只取数与组合、复合组件只负责展示：便于把真实业务截图与组件预览截图区分开，配合 `check:ui` 门禁防止样式与控件失控。
- 字体随包内置、Mermaid 按需加载：桌面端离线可用，首屏不为图表库买单。

## 取舍
- 得到：两套主题一致的语义 token、键盘可达的 Radix 交互、可单测的纯函数与可重复的截图脚本。
- 付出：没有现成组件市场，每个变体都要自己维护；Mermaid 动态分块仍让渲染层主包约 3 MB（本地加载，可接受）；界面暂只有简体中文。

## 会在哪里坏
- 门禁只扫 `pages/` 与 `components/patterns/`：`components/ui/` 允许写原生控件与颜色，但新增颜色必须先落到 `tokens.css`，否则主题会脱节。
- 原生保存 / 打开对话框或麦克风权限被系统拒绝 → 导出返回 `saved: false` 不提示成功；录音弹出中文错误提示，不阻塞其他功能。
- 窄于 1040px 的窗口不保证布局：窗口 `minWidth: 1040` 已托底；更小屏幕可能截断 Welcome 的建议卡片。
- 流式回答过长时用户上滑 → `MessageList` 停止自动滚动并显示右下角「回到底部」；新消息开始或切换会话时重置到底部。
- Mermaid 语法错误 → 卡片内展示错误原因，不抛出到页面；其余 Markdown 不受影响。
- 主题在系统切换时 → `matchMedia` 变化会触发 `useResolvedTheme` 更新；`theme` 固定为 dark / light 时忽略系统变化。

## 答辩记录
| 日期 | 范围 | 讲对 | 漏掉 | 讲错 → 已弄懂 |
|---|---|---|---|---|
