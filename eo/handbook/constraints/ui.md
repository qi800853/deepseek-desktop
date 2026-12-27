# UI：电子端四层组件与样式参数

**何时读**：写页面、加组件、改样式、截图验收前。通用规则见 通用：web-ui（`~/.codebuddy/skills/eo-skills/eo-shared/constraints/web-ui.md`）；本篇只写本项目的参数、例子与特有规则，不复制通用篇正文。

## 参数
- Token 唯一来源：`src/renderer/styles/tokens.css`（语义 CSS 变量 + Tailwind `@theme` 映射）；数值依据 `DESIGN.md`
- 第 1 层原子与变体：`src/renderer/components/ui/`，统一入口 `src/renderer/components/ui/index.ts`；含 Button、IconButton、Input、Textarea、Badge、Switch、SegmentedControl、Tooltip、Dialog、AlertDialog、DropdownMenu、Tabs、ScrollArea、Spinner、Skeleton、EmptyState 等
- 第 2 层复合与骨架：`src/renderer/components/patterns/`，统一入口 `src/renderer/components/patterns/index.ts`；含品牌标识、侧栏、会话列表、输入区、消息流、思考面板、搜索卡片、引用角标、设置面板、向导步骤壳等
- 第 3 层页面：`src/renderer/pages/`（`OnboardingPage`、`ChatPage`、`DesignSystemPage`），只取数据、编排状态、组合前两层，不写样式
- 组件预览页：`#/design-system`（开发与门禁用，展示第 1、2 层组件在亮/暗双主题下的状态）
- 样式：Tailwind CSS v4 + CSS 变量；`dark:` 变体由 `html.dark` 驱动；主题切换只改 `<html data-theme>` 与 `.dark`
- 图标库：`lucide-react`，统一尺寸 16 / 18 / 20，颜色走 `currentColor`
- 动效兜底：`motion`（`MotionConfig reducedMotion="user"`）；纯 CSS 能做的状态过渡不引 motion
- 第三方组件包装：Radix UI 原语只能经 `components/ui/` 包一层并导出，页面与复合组件不得直接 import `@radix-ui/*` 或绕过入口引用内部文件
- Markdown 渲染：`patterns/markdown/` 封装 `react-markdown`；代码高亮 `rehype-highlight`，公式 `rehype-katex`，图表 `mermaid` 按需加载；生成的 `<button>` / `<pre>` 属于渲染产物，不受裸控件禁令约束

## 本项目特有的规则
- 页面与 patterns 不出现 `#hex`、`rgb(`、`hsl(` 等裸色值；SVG 品牌图形只用 `currentColor` 或 `var(--color-*)`——保证双主题不脱节（来源：web-ui 红线）
- 不出现第三方非语义颜色类（如 `bg-blue-500`、`text-slate-400`）；只用 `bg-background`、`text-muted-foreground` 等语义类——换主题即换 token
- 页面与 patterns 不放 `.css` 文件；确需全局样式只允许 `styles/` 下的 token 与基础层
- 图标按钮必须有 `aria-label`，对话框必须有标题与关闭入口，焦点环使用 `ring-ring`（键盘可达是验收项）
- 截图验收路径：用真实 Electron 应用窗口，以 `DEEPSEEK_BASE_URL` 指向本地 mock API 注入测试数据；组件预览页截图只证明组件本身

## 门禁
- `npm run check:ui`（`scripts/check-ui-boundaries.mjs`）：扫 `pages/` 与 `patterns/` 的裸原生控件、私有 css 文件、裸色值/非语义颜色类、绕过 `components/ui` 入口的导入、直接导入 `@radix-ui/*`
- `npm run typecheck` 与 `npm run test`：类型与行为回归
- 代码审查按通用篇规则逐条核对；违反记 P1
