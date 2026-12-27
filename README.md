<div align="center">

<img src="build/icon.png" width="104" alt="DeepSeek Desktop 图标" />

# DeepSeek Desktop

**把 DeepSeek 放进你的桌面。** 清欢维护的非官方 DeepSeek API 桌面客户端，基于 Electron 打造，支持 Windows 10/11；把网页端同款的思考模式、联网搜索与来源引用、文件问答和语音装进桌面。

[![Release](https://img.shields.io/github/v/release/qi800853/deepseek-desktop?style=flat-square&color=4d6bfe&label=release)](https://github.com/qi800853/deepseek-desktop/releases/latest)
[![CI](https://github.com/qi800853/deepseek-desktop/actions/workflows/ci.yml/badge.svg)](https://github.com/qi800853/deepseek-desktop/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-4d6bfe?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-45d6e8?style=flat-square)](#下载安装)
[![Electron](https://img.shields.io/badge/Electron-45-2b2e3a?style=flat-square&logo=electron)](package.json)
[![Stars](https://img.shields.io/github/stars/qi800853/deepseek-desktop?style=flat-square&color=ffb454&label=stars)](https://github.com/qi800853/deepseek-desktop/stargazers)

[简体中文](README.md) · [English](README.en.md)

</div>

> [!IMPORTANT]
> 本项目由 **清欢** 独立维护，是**非官方开源项目**，与 DeepSeek 官方及深度求索公司无关。
> 它只调用你自己的 DeepSeek 开放平台 API Key，不内嵌 `chat.deepseek.com`，也不代表官方立场。

<p align="center">
  <img src="docs/screenshots/01-hero-dark.png" alt="DeepSeek Desktop 深海暗色主界面：深度思考、联网搜索来源卡片与带引用的回答" width="100%" />
</p>
<p align="center"><sub>深海暗色主界面：思考过程、联网搜索来源卡片、带引用角标的回答，以及模型 / 思考强度 / 联网开关</sub></p>

## 为什么是它

`chat.deepseek.com` 需要账号登录，不接受 API Key；而 DeepSeek 开放平台已经把网页端同款对话能力带进了 API——联网搜索、深度思考搜索、阅读链接、文件解析、会话标题、语音与内容安全。

**DeepSeek Desktop 把这些能力装进了一个安静、好看、可自己构建的 Windows 桌面应用：**

- **三步配置向导**：第一次打开跟着向导填入 API Key，校验通过后用 Windows DPAPI 加密保存在本机。
- **模型与思考强度随手调**：`DeepSeek V4.1 Flash` / `DeepSeek V4 Pro`，思考 `关闭` / `低` / `高` / `极深` 四档。
- **真正可用的联网搜索**：`deepseek_web_search` 搜索卡片带站点图标、摘要与来源链接，回答里带可点击的引用角标；开启思考时自动升级为深度思考搜索。
- **文件与图片问答**：PDF、Word、PPT、纯文本、代码、表格、EPUB 与图片，通过 Files API 上传后以 `file_id` 引用。
- **语音输入与朗读**：16 kHz PCM WAV 录音直连 ASR；回答可一键朗读，音色可选「海星 / 暗潮」。
- **完整会话体验**：自动标题、流式输出、停止生成、编辑重发、重新生成、重命名、置顶、搜索、导出 Markdown、一键备份 / 导入、清空全部对话。
- **深海暗色 + 浅色双主题**：默认跟随系统，也可以固定为「深海夜航」暗色或雾白浅色，切换即时生效。
- **本地优先**：会话存 IndexedDB，API Key 只用 `safeStorage` 加密存于主进程；渲染层拿不到明文密钥。

## 核心能力与 API 映射

| 能力 | 桌面端做了什么 | 用到的 DeepSeek API |
| --- | --- | --- |
| 深度思考 | 四档切换；思考过程实时流式展示，可折叠、可计时 | `thinking: {type}` + `output_config.effort`（`low` / `high` / `max`） |
| 模型选择 | Flash / Pro 卡片式选择，输入框左下角随时切换 | `model: deepseek-flash` / `deepseek-v4-pro` |
| 联网搜索 | 搜索卡片、来源站点、可展开更多来源；深度思考搜索多步工具调用逐步呈现 | `tools: deepseek_web_search` |
| 阅读链接 | 自动识别消息里的链接，先展示已阅读卡片，再回传 `signature` 保持上下文 | `tools: deepseek_read_url` + `read_link` 块原样回传 |
| 文件 / 图片输入 | 压缩图片、按类型选择解析方式；上传状态、失败提示、单条最多 6 个附件 | Files API：`text_recognition`（PDF / Office / PPT）、`user_data`（文本 / 代码 / 表格 / EPUB），图片直接上传 |
| 会话标题 | 首轮请求开启标题，自动写入侧栏；可手动重命名锁定 | `title: {enabled: true}`，读取 `delta.title` |
| 朗读回答 | 点击朗读按钮流式取回音频并播放，可随时停止 | `POST /v1/tools/tts`（`stella` / `tide`） |
| 语音输入 | 浏览器录音 → 重采样为 16 kHz 单声道 16-bit WAV → 转写并插入输入框 | `POST /v1/tools/asr` |
| 内容安全 | 开启基础风控；拒答时展示专门提示，不把被拒内容当作正常回答 | `safety_check: {level: "high"}`，`stop_reason: "refusal"` |
| 用户元信息 | 自动附带日期、中文星期、所在地、平台 `App` 与语言 `中文` 的快照 | `role: "latest_reminder"` 消息（严格遵循 API 格式） |
| Markdown 渲染 | GFM 表格 / 任务列表、代码高亮与复制、KaTeX 公式、Mermaid 图表按需渲染 | 客户端渲染 |
| 会话与数据 | IndexedDB 本地持久化；备份 JSON 导入前整体校验；导出文件永远不含 API Key | 本地数据层 |

## 界面截图

截图来自**真实运行的 Electron 窗口**，通过 `tests/e2e/run.mjs --screenshots` 自动截取；其中的对话数据由 `tests/mock/deepseek-server.mjs` 本地模拟 API 生成，不代表真实模型回复，也不会消耗 API 额度。

| 首次启动向导 | 按习惯偏好开始 |
| --- | --- |
| <img src="docs/screenshots/02-onboarding.png" alt="首次启动向导：把 DeepSeek 放进你的桌面" width="100%"> | <img src="docs/screenshots/03-onboarding-preferences.png" alt="向导第三步：默认模型、思考强度、联网搜索与外观主题" width="100%"> |
| **思考过程可展开** | **模型与思考强度菜单** |
| <img src="docs/screenshots/04-thinking.png" alt="展开思考过程" width="100%"> | <img src="docs/screenshots/05-thinking-levels.png" alt="思考强度四档菜单" width="100%"> |
| **浅色主题与代码高亮** | **设置对话框** |
| <img src="docs/screenshots/08-light-code.png" alt="浅色主题下的 TypeScript 代码高亮" width="100%"> | <img src="docs/screenshots/07-settings.png" alt="设置对话框：主题、默认模型与思考强度" width="100%"> |

<details>
<summary>更多截图：模型菜单、KaTeX 公式、Mermaid 流程图、文件问答</summary>

| 模型选择 | 数学公式（KaTeX） |
| --- | --- |
| <img src="docs/screenshots/06-models.png" alt="模型选择菜单" width="100%"> | <img src="docs/screenshots/09-math-dark.png" alt="水池注水问题与 KaTeX 公式渲染" width="100%"> |
| **Mermaid 流程图** | **上传文档后提问** |
| <img src="docs/screenshots/11-mermaid-dark.png" alt="Mermaid 请求重试流程图" width="100%"> | <img src="docs/screenshots/10-file-chat.png" alt="上传 Markdown 文档后的对话" width="100%"> |

</details>

## 下载安装

前往 [Releases](https://github.com/qi800853/deepseek-desktop/releases/latest) 下载最新版本：

| 产物 | 适合谁 | 说明 |
| --- | --- | --- |
| [`DeepSeek-Desktop-Setup-1.0.1.exe`](https://github.com/qi800853/deepseek-desktop/releases/latest/download/DeepSeek-Desktop-Setup-1.0.1.exe) | 大多数用户（推荐） | NSIS 安装包，可选安装目录，自动创建桌面与开始菜单快捷方式 |
| [`DeepSeek-Desktop-1.0.1-win-x64-portable.zip`](https://github.com/qi800853/deepseek-desktop/releases/latest/download/DeepSeek-Desktop-1.0.1-win-x64-portable.zip) | 不想安装、想放 U 盘 | 解压后双击 `DeepSeek Desktop.exe` 即用，用户数据仍在 `%APPDATA%` |

- 系统要求：Windows 10 / 11 x64。
- 校验值：[`SHA256SUMS.txt`](https://github.com/qi800853/deepseek-desktop/releases/latest/download/SHA256SUMS.txt)。
- 本构建**未做代码签名**，首次运行可能出现 SmartScreen 提示：点击「更多信息 → 仍要运行」即可。介意的话可以按下方步骤从源码自行构建。
- 安装版与便携版共用同一份用户数据目录，卸载时不会删除你的对话与设置。

### 三步开始使用

1. 打开 [DeepSeek 开放平台 API Keys](https://platform.deepseek.com/api_keys) 创建一个 API Key（需要账户有可用余额）。
2. 安装或解压后启动应用，在向导第 2 步粘贴 API Key——应用会调用 `GET /models` 校验（不产生费用），并用系统加密保存。
3. 在第 3 步选好默认模型、思考强度、联网搜索与主题，进入后就可以开始对话了。

> 费用说明：调用 DeepSeek API 产生的 Token 费用由你的开放平台账户承担；本应用本身不收取任何费用，也不会把 API Key 上传到除你配置的 API 地址之外的任何地方。

## 本地开发

环境要求：Node.js 22+（开发时使用 Node 26）、npm 11、Windows 10/11。项目**已内置国内镜像配置**（`.npmrc` 与 `electron-builder.yml`）：

```ini
registry=https://registry.npmmirror.com/
electron_mirror=https://npmmirror.com/mirrors/electron/
electron_custom_dir={{ version }}
electron_builder_binaries_mirror=https://npmmirror.com/mirrors/electron-builder-binaries/
```

```bash
git clone https://github.com/qi800853/deepseek-desktop.git
cd deepseek-desktop
npm install          # 通过 npmmirror 下载 Electron 二进制
npm run dev          # electron-vite 开发模式（渲染层 HMR）
npm run build        # 构建到 out/
npm run dist:win     # 生成 NSIS 安装包 + 便携 zip 到 release/
```

> npm 11 会把 `electron_mirror` 等配置提示为 “Unknown project config”，这是 npm 对第三方配置项的普通警告，`@electron/get` 与 `electron-builder` 仍会读取；不需要删除。

| 命令 | 作用 |
| --- | --- |
| `npm run typecheck` | 主进程、preload、渲染层与测试的 TypeScript 严格检查 |
| `npm run lint` | oxlint 静态检查 |
| `npm run check:ui` | 扫描页面 / 复合组件层的裸原生控件、私有 CSS、裸色值、非语义颜色类与绕过入口的导入 |
| `npm run test` | 36 个 Vitest 单元测试（请求构造、SSE、流合并、引用视图、HTTP 错误映射、加密存储、备份校验等） |
| `npm run test:e2e` | 启动构建后的真实 Electron，对接本地 mock API 完成端到端冒烟 |
| `npm run screenshots` | 同上并重新生成 `docs/screenshots/` 下的全部截图 |
| `npm run icon` | 从 `build/icon.svg` 重新生成 PNG 与 ICO 图标 |

### 环境变量

| 变量 | 用途 |
| --- | --- |
| `DEEPSEEK_API_KEY` | 可选。不写入设置文件，直接作为 API Key 使用；设置页会显示「环境变量」来源。 |
| `DEEPSEEK_BASE_URL` | 可选。把主进程的 API 请求指向本地 mock 或自建代理，默认 `https://api.deepseek.com`。 |
| `DEEPSEEK_USER_DATA` | 可选。覆盖 Electron 用户数据目录，端到端测试用它隔离环境。 |
| `DEEPSEEK_E2E_SAVE_DIR` | 仅测试用。设置后导出文件直接写入该目录而不弹出系统保存对话框。 |

## 项目结构

```text
deepseek-desktop/
├─ src/
│  ├─ main/                 Electron 主进程：窗口、密钥、API 流、文件、TTS / ASR、保存对话框
│  ├─ preload/              contextBridge 白名单 IPC
│  ├─ shared/               主/渲染共享类型、请求构造、流事件合并、回答视图（纯函数，有单测）
│  └─ renderer/
│     ├─ styles/            tokens.css（唯一样式来源）与 Markdown 排版
│     ├─ components/ui/     第 1 层：Button、Input、Dialog、Dropdown、Tabs 等原子与变体
│     ├─ components/patterns/ 第 2 层：侧栏、输入区、消息流、思考卡片、设置、向导壳等复合组件
│     ├─ pages/             第 3 层：OnboardingPage、ChatPage、DesignSystemPage（#/design-system）
│     ├─ stores/            Zustand：应用设置 / 会话与流状态
│     └─ lib/               IndexedDB、附件预处理、录音转 WAV、主题与工具函数
├─ tests/
│  ├─ unit/                 Vitest 单元测试
│  ├─ mock/                 本地 DeepSeek API mock（SSE 流、文件上传、TTS、ASR）
│  └─ e2e/                  Playwright + Electron 真实窗口冒烟与截图脚本
├─ scripts/                 图标生成、UI 边界门禁
├─ build/                   应用图标源文件与生成物
├─ docs/screenshots/        README 截图（真实 Electron 窗口 + mock 数据）
├─ DESIGN.md                设计系统与 token 说明
├─ eo/                      项目的决策、路线图、约束与变更记录
└─ electron-builder.yml     Windows 安装包与便携版配置
```

### 架构与数据流

```mermaid
flowchart LR
  UI["React 渲染层<br/>tokens + 四层组件"] -->|"window.deepseekDesktop（白名单 IPC）"| PRE["preload<br/>contextBridge"]
  PRE --> MAIN["Electron 主进程"]
  MAIN -->|"Messages / Files / TTS / ASR"| API["api.deepseek.com（或 DEEPSEEK_BASE_URL）"]
  UI --> IDB[("IndexedDB：会话与消息")]
  MAIN --> CFG[("userData/settings.json<br/>safeStorage 加密的 API Key")]
  MAIN --> EXT["shell.openExternal：仅 http/https 外链"]
```

对话走 Anthropic 兼容的 `POST /anthropic/v1/messages`：流式事件里的 `thinking`、`server_tool_use`、`web_search_tool_result`、`web_fetch_tool_result`、`text` 与 `citations_delta` 被合并为消息内容块；下一轮请求时只回传正文与带 `signature` 的 `read_link` 块，思考、搜索卡片等展示块不会污染上下文。

### 安全与隐私

- 渲染窗口开启 `contextIsolation`、`sandbox`，关闭 `nodeIntegration`；系统能力只经 `src/preload/index.ts` 暴露的白名单通道调用。
- API Key 只存在主进程：`safeStorage.encryptString`（Windows 上即 DPAPI）加密后写入 `settings.json`；`settings:get` 只返回 `hasApiKey` 与掩码，不返回明文。导出备份、错误对象与日志都不包含密钥。
- 生产构建在 `index.html` 注入 CSP：`default-src 'self'`、`script-src 'self'`、`connect-src 'self'`；渲染层不直连外网 API。
- 外链只允许 `http:` / `https:`，统一经 `shell.openExternal` 打开；禁止页面内导航与新窗口，拒绝 `webview` 挂载。
- 所有会话、附件预览与草稿仅保存在本机；除 DeepSeek API（或你配置的 `DEEPSEEK_BASE_URL`）外不向任何第三方发送数据。

## 测试与截图

```text
npm run check        # typecheck + check:ui + 36 个单元测试
npm run test:e2e     # 真实 Electron + 本地 mock API 的端到端冒烟
npm run screenshots  # 重新截取 docs/screenshots/*.png
```

端到端脚本覆盖：三步向导与无效 / 有效 Key 校验、流式思考 + 联网搜索 + 引用、展开思考、模型与思考强度菜单、设置与密钥标签页、浅色 / 暗色切换、代码高亮与表格、Pro + 极深思考追问的请求体校验、KaTeX 公式、Mermaid 流程图按需渲染、TTS 调用、文件上传并随消息发送、编辑重发、重新生成、备份导出（校验不含密钥）与覆盖导入、侧栏重命名、关闭重启后的设置与会话持久化。

## 贡献与反馈

欢迎 Issue、PR 与 Star。开始之前请读 [`CONTRIBUTING.md`](CONTRIBUTING.md) 与 [`AGENTS.md`](AGENTS.md)（项目约定、UI 边界与提交前缀）。

- 报告 Bug / 提功能建议：[GitHub Issues](https://github.com/qi800853/deepseek-desktop/issues)
- 查看设计与取舍：[`DESIGN.md`](DESIGN.md)、[`eo/decisions.md`](eo/decisions.md)
- 如果这个项目对你有帮助，欢迎点亮一颗 Star，让更多人看到它。

## 免责声明

- 本项目是**非官方**开源项目，与 DeepSeek 官方、深度求索公司不存在隶属、合作或背书关系。
- 项目名称与界面中出现的 “DeepSeek” 仅用于说明所调用的 API 服务；界面与图标为原创设计。
- 使用本软件调用 DeepSeek API 产生的一切费用、内容与合规责任由使用者自行承担；请遵守 [DeepSeek 开放平台服务协议](https://cdn.deepseek.com/policies/zh-CN/deepseek-open-platform-terms-of-service.html) 与适用法律法规。
- 软件按 MIT 协议“原样”提供，不附带任何明示或暗示的担保。

## 致谢

- [DeepSeek API 文档](https://api-docs.deepseek.com/zh-cn/)：模型、思考模式、联网工具、文件解析、语音与安全指南。
- [deepseek-ai/chat-demo](https://github.com/deepseek-ai/chat-demo)：官方开源演示客户端，协议用法与交互设计的重要参考（MIT）。
- [Electron](https://www.electronjs.org/)、[React](https://react.dev/)、[Tailwind CSS](https://tailwindcss.com/)、[Radix UI](https://www.radix-ui.com/)、[Lucide](https://lucide.dev/)、[Motion](https://motion.dev/) 与所有开源依赖的作者。

## License

[MIT](LICENSE) © 2026 [清欢](https://github.com/qi800853)
