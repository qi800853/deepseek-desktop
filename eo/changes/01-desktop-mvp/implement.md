# 01 desktop-mvp — 实现与自验

## 交付

- **工程**：Electron 45 + electron-vite 6 + React 19 + TypeScript 7 + Tailwind CSS v4 + Radix 原语 + Lucide + Motion + Zustand + idb；国内镜像写入 `.npmrc` 与 `electron-builder.yml`。
- **主进程**：窗口与自定义标题栏、单实例锁、权限与导航拦截、生产 CSP 注入、`SettingsStore`（`safeStorage` 加密）、`DeepSeekClient`（Messages SSE、Files、TTS、ASR）、`SseParser`、`files:save-text` 原生保存。
- **preload / shared**：白名单 IPC 与类型；请求构造、流事件合并、回答视图、错误映射等纯函数。
- **界面**：四层组件；`OnboardingPage` 三步向导；`ChatPage`（侧栏、头部配置徽章、欢迎页、消息流、输入区、设置、Toast）；`DesignSystemPage`（`#/design-system`）。深海暗色 / 浅色双主题，默认跟随系统。
- **能力**：模型 Flash / Pro，思考 关闭 / 低 / 高 / 极深，联网搜索与深度思考搜索、阅读链接、引用、标题、附件（图片压缩 / 文档 / 语料）、TTS、ASR、拒答处理、Markdown / 代码高亮 / KaTeX / Mermaid、编辑重发、重新生成、重命名、置顶、搜索、导出 Markdown、JSON 备份导入导出、清空全部对话。
- **资产**：`build/icon.svg` 原创图标与生成物 `icon.png` / `icon.ico`；`docs/screenshots/01..11` 截图；`build/social-preview.png`；`README.md`、`README.en.md`、`CHANGELOG.md`、`CONTRIBUTING.md`、`LICENSE`、CI。
- **产物**：`release/DeepSeek-Desktop-Setup-1.0.0.exe`（NSIS x64）、`release/DeepSeek-Desktop-1.0.0-win-x64-portable.zip`（zip x64）、`release/SHA256SUMS.txt`。

## 自验（2026-12-27）

| 检查 | 结果 |
|---|---|
| `npm run typecheck` | 通过 |
| `npm run lint` | 0 error / 0 warning（收尾时重跑确认） |
| `npm run check:ui` | 通过，扫描 22 个页面 / 复合组件文件无违规 |
| `npm run test` | 4 个测试文件，36 个用例全部通过 |
| `npm run build` | 通过，生产 HTML 注入 CSP |
| `npm run test:e2e`（开发构建） | 通过：models=2，messages=8，files=1，tts=1；含向导、流式搜索与引用、展开思考、菜单、设置、浅色、代码 / 表格、Pro+极深追问、KaTeX、Mermaid 流程图、TTS、文件上传、编辑重发、重新生成、备份导出与覆盖导入、重命名、重启持久化 |
| 打包后 `win-unpacked` + 完整 e2e | 通过（同样 8 次消息请求、1 次上传、1 次 TTS；最终重建产物复跑通过） |
| 便携 zip 解压 + 完整 e2e | 通过 |
| NSIS `/S` 安装到 `tmp/eo/install-test` + 完整 e2e | 通过；静默卸载后快捷方式、注册表项与程序文件已移除（空目录随后清理） |
| `npm run screenshots` | 生成 11 张真实 Electron 窗口截图 + 社交预览图 |

### 截图清单
`01-hero-dark.png` 暗色联网搜索主界面 · `02-onboarding.png` 向导第 1 步 · `03-onboarding-preferences.png` 向导第 3 步 · `04-thinking.png` 展开思考 · `05-thinking-levels.png` 思考强度菜单 · `06-models.png` 模型菜单 · `07-settings.png` 设置 · `08-light-code.png` 浅色代码高亮 · `09-math-dark.png` KaTeX 公式 · `10-file-chat.png` 文件问答 · `11-mermaid-dark.png` Mermaid 流程图。

截图全部来自真实运行的 Electron 窗口，数据由 `tests/mock/deepseek-server.mjs` 本地模拟 API 注入；未使用静态 HTML 或组件预览页冒充。

## 取舍与已知限制

- 未做代码签名：Windows SmartScreen 可能提示；README 已说明。
- 未测试真实 DeepSeek API Key 的端到端对话（环境中无可用 Key）；协议字段依据 2026-12-27 官方文档与单元测试验证，mock 严格按 Messages SSE 结构生成事件。真实 API 的细微字段差异是首要回归观察点。
- ASR 仅做客户端协议单测，未做真实麦克风录音的端到端录制（e2e 环境无声卡输入）；界面在无权限 / 无设备时给出中文错误提示。
- 自动更新、DeepSeek 网页端导出 ZIP 导入、macOS / Linux 构建、英文界面留待 M4。
- 静默安装后 `runAfterFinish: true` 会自动拉起应用；这是面向真实用户的预期行为，测试时需先关闭该进程再卸载。

## 发布记录（2026-12-27）

- 仓库：https://github.com/qi800853/deepseek-desktop （公开；描述、13 个 topics、主页均已在 `gh repo edit` 中设置）
- Release：https://github.com/qi800853/deepseek-desktop/releases/tag/v1.0.0
  - Setup exe：124,844,131 字节，SHA-256 `69dad989ad493caa89becd48555eeb9e56a7b8575347506a771c4f9a2b982879`
  - 便携 zip：157,020,030 字节，SHA-256 `b6897c9a9881c92dc668345508b6d41bb5628495ec308eefb9956e42e84b0681`
  - `SHA256SUMS.txt`：209 字节，与本地 `sha256sum` 输出一致（`gh release download` 复核）
- 发布后修复了 Mermaid v13 暗色主题的标签可读性，重建产物并以 `gh release upload --clobber` 替换了 v1.0.0 的三个资产、同步更新 Release Notes 校验值；最终产物三种形态再次验证通过。
- CI：push 触发的 `CI` 工作流通过（run 52081253137、52081815138；最终文档提交后由仓库 Actions 再次验证）。
- 社交预览图：`build/social-preview.png` 已生成；GitHub 不提供 CLI 上传接口，待网页手动设置。

## v1.0.1 修复记录（2026-12-27）

- **问题**：用户安装 v1.0.0 后首次发送消息，真实 API 返回 `400 Invalid 'messages.0.content': unknown platform 'Windows'`。
- **原因**：`formatLatestReminder()` 接收了 `platformLabel()` 返回的 `Windows`；API 契约要求 `<date>,<weekday>,<location>,<platform>,<language>`，`platform` 只能是 `App` 或 `Web`，`weekday` 用 `language` 对应语言书写，`language` 为语言自称（如 `中文`）。
- **修复**：`formatLatestReminder(now, platform: 'App' | 'Web' = 'App')` 固定输出 `<YYYY-MM-DD>,星期X,中国,App,中文`；删除 `platformLabel()`；mock 增加与真实 API 一致的 `latest_reminder` 校验（日期合法性、中文星期与日期匹配、语言 `中文`、平台 `App|Web`、后必须紧接 `user`），e2e 断言首轮 reminder；侧栏版本号改读 `appInfo.version`，向导顶部移除写死版本号；版本号升到 1.0.1。
- **验证**：`npm run typecheck`、`npm run check:ui`（22 文件）、`npm run test`（36 用例）、`npm run build`、`npm run test:e2e`（8 次流式请求 + 文件 + TTS + Mermaid，非法 reminder 会被 mock 400 拒绝）全部通过；v1.0.1 的解压目录、便携 zip 解压产物、NSIS 静默安装产物各跑通一次完整 e2e，安装测试后静默卸载并确认快捷方式与程序文件移除。
- **Release**：https://github.com/qi800853/deepseek-desktop/releases/tag/v1.0.1
  - Setup exe：124,841,198 字节，SHA-256 `39f94cbf855fa7dac789559d6abf20eb740e54886aaad79ff97267f44d56c1d3`
  - 便携 zip：157,020,569 字节，SHA-256 `4e660e9b33410f81d9e4d415fe5c25db30a243ba8d1fa4287494011f5a0eb8a3`
  - `SHA256SUMS.txt`：209 字节（与本地 sha256sum 一致）
- 真实 API 验证仍受限于环境无可用 Key：本次错误由用户真实调用暴露，修复后以「官方文档规则 + mock 严格校验 + 单测 + e2e」四层确认；首次真实调用仍建议观察。
- **旧版本清理**：按用户要求只保留 v1.0.1；GitHub Release `v1.0.0` 与 tag `v1.0.0` 已删除，`release/` 下的 1.0.0 安装包、便携 zip 与 blockmap 已删除，`release/` 仅保留 1.0.1 产物。

## 站内分发准备（2026-12-27）

- **Topics**：13 → 19，新增 `llm-client`、`ai-chat`、`ai-assistant`、`windows-desktop`、`local-first`、`deepseek-v4`；按用户要求只加 `deepseek-v4` 一个模型词，保留 1 个空位（GitHub 单仓库上限 20）。
- **Description**：改为中英混排 `Unofficial DeepSeek desktop client (DeepSeek 桌面版 / 客户端) for Windows — Electron + React, thinking effort, web search with citations, files, voice.`。
- **Discussions**：`has_discussions` false → true；GitHub GraphQL 无创建分类的 mutation、REST 也没有分类接口，因此三个中文分类无法通过 API 创建；已用现有最接近的默认分类（Ideas / Q&A / General）创建 3 条种子帖（#1 功能建议、#2 安装问题、#3 使用技巧）。待用户在网页手动建分类后，可用 `updateDiscussion(categoryId)` 把帖子移入。
- **README 前 10 行**：首段定位句与紧随其后的句子补齐 `Windows`、`Electron`、`联网搜索`、`思考模式`；6/6 命中，徽章位置（第 9–14 行）与整体结构未动。
- **社交预览图**：新做 `build/social-preview.png`（1280×640，深海底色 + 图标 + “DeepSeek Desktop” + “用你自己的 API Key”）；未上传，待用户在仓库 Settings → Social preview 手动上传。旧 `docs/social-preview.png` 已删除。
- **Release**：v1.0.1 正文重写为关键词 + 变更点 + 能力 + 下载校验 + 验证情况；不重建 v1.0.0。
- **未做（等草案确认）**：Pages 落地页、winget 清单/PR、awesome 列表调研、三份发布文案、48 小时投放表。
