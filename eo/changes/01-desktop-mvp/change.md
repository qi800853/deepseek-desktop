# 01 desktop-mvp — DeepSeek Desktop v1.0.0

- 类型：功能（首个公开版本）
- 状态：已交付（待归档）
- 日期：2026-12-27

## 1. 解决什么问题

用户想要一个 Electron 开发的 DeepSeek 桌面端：复用 `chat.deepseek.com` 的全部对话能力，首次打开有分步配置向导，填入 API Key 即可使用；可选模型并调节思考深度；需要国内镜像下载 Electron 二进制、合适的组件库美化；项目开源、作者清欢，并发布到 GitHub 争取关注。

**已定结论**
- 集成路线：原生 API 客户端（用户选定）。`chat.deepseek.com` 要账号登录且不接受 API Key，而开放平台 API 已提供网页端同款 Chatbot 能力。
- 视觉方向：深海暗色为主，支持浅色，默认跟随系统（用户选定）。用 Radix 原语 + Tailwind v4 + CVA + Lucide + Motion 封装四层组件。
- 首发：Windows NSIS 安装包 + 便携 zip（用户选定），仓库 `qi800853/deepseek-desktop`，MIT，作者清欢。
- 对话协议：Anthropic 兼容 Messages API；密钥与网络请求放主进程，`safeStorage` 加密存储。

## 2. 范围

**做**：三步向导、API Key 校验与系统加密、模型选择（Flash / Pro）、思考强度（关闭 / 低 / 高 / 极深）、联网搜索与深度思考搜索、阅读链接、文件 / 图片问答、会话标题、TTS 朗读、ASR 语音输入、内容安全拒答处理、Markdown / 代码 / KaTeX / Mermaid、会话管理（搜索 / 重命名 / 置顶 / 删除 / 编辑重发 / 重新生成 / 导出 Markdown）、备份导出与导入、清空、双主题、组件预览页、中文 / 英文 README、CI、Windows 安装包与便携版、v1.0.0 Release。

**不做（留给 M4）**：自动更新、导入 DeepSeek 网页端导出 ZIP、macOS / Linux 构建、多语言界面、代码签名。

## 3. 验收标准与证据

| AC | 标准 | 证据 |
|---|---|---|
| AC1 | 首次启动进入三步向导；错误 Key 被拒绝并提示，正确 Key 校验后加密保存且界面不出现明文 | e2e 向导段；`tests/unit/settings.test.ts`（磁盘文件不含明文） |
| AC2 | 主界面模型 / 思考 / 联网可调；请求体含 `thinking`、`output_config.effort`、`tools`、`title`、`safety_check` | e2e 搜索请求与 Pro + 极深追问断言；`tests/unit/chat.test.ts`、`sse-api.test.ts` |
| AC3 | 流式展示思考、联网搜索卡片、引用角标与 Markdown 回答；可展开思考、停止生成 | e2e 搜索段截图 `01/04`；`applyStreamEvent`、`buildReplyView` 单测 |
| AC4 | 代码高亮、表格、KaTeX 公式正确渲染；浅色 / 暗色切换即时生效并持久化 | e2e 代码段与数学段；截图 `08/09` |
| AC5 | 文件上传后以 `file_id` 随消息发送；Pro 模型下阻止图片发送 | e2e 文档上传段 + `hasFile` 断言；单测 `buildRequestMessages` |
| AC6 | 编辑重发替换原提问、重新生成再次请求、备份导出不含密钥、覆盖导入成功、侧栏重命名 | e2e 编辑 / 重生成 / 备份段 |
| AC7 | TTS 请求成功；ASR 请求构造正确 | e2e TTS 断言；`sse-api.test.ts` ASR 单测 |
| AC8 | 关闭重启后跳过向导并恢复会话与主题；密钥与设置仍在 | e2e 重启段 |
| AC9 | 安全基线：contextIsolation / sandbox、preload 白名单、生产 CSP、外链拦截、密钥不出主进程 | 打包应用启动检查 CSP；e2e 检查侧栏 / 设置 / 备份均无明文；代码审查 `src/main/index.ts` |
| AC10 | Windows 安装包、便携 zip、解压目录均可启动并通过完整 e2e | 三种形态各跑一次 `tests/e2e/run.mjs` 通过（2026-12-27） |
| AC11 | UI 边界门禁、类型检查、lint、单测、构建全绿 | `npm run check`、`npm run lint`、`npm run build` 输出 |

## 4. 必读约束
- `eo/handbook/constraints/ui.md` + 通用：web-ui（四层组件、无裸色值、截图来自真实业务路由）
- `eo/handbook/constraints/electron.md`（主进程边界、IPC 白名单、密钥、CSP、外链）
- 通用：comments、commit
