# 更新日志

## v1.0.1 — 2026-12-27

修复安装后首次发送消息即报 400 的问题。

### 修复

- `latest_reminder` 的平台字段由 `Windows` 改为 API 允许的 `App`，格式严格为 `<date>,<中文星期>,<location>,App,中文`。此前真实 API 会返回 `Invalid 'messages.0.content': unknown platform 'Windows'`，导致 v1.0.0 无法开始对话。
- 侧栏底部版本号改为读取应用实际版本；向导顶部移除写死的版本号。
- 本地 mock API 增加与真实 API 一致的 `latest_reminder` 校验（日期、中文星期、平台 `App|Web`、语言 `中文`、后接 user 消息），端到端测试新增对应断言，防止回归。

## v1.0.0 — 2026-12-27

首个公开版本。

### 新增

- Electron 45 + React 19 + TypeScript 7 + Tailwind CSS v4 桌面客户端，支持 Windows 10/11 x64。
- 首次启动三步向导：欢迎 → API Key 校验与系统加密保存 → 默认模型、思考强度、联网搜索与外观偏好。
- 模型选择：`DeepSeek V4.1 Flash` 与 `DeepSeek V4 Pro`；思考强度四档：关闭 / 低 / 高 / 极深。
- 联网搜索、深度思考搜索、阅读链接：来源卡片、可展开更多来源、回答内引用角标。
- 文件与图片问答：PDF / Word / PPT / 文本 / 代码 / 表格 / EPUB / 图片，Files API 上传与 `file_id` 引用。
- 语音：朗读回答（TTS，海星 / 暗潮）与语音输入（ASR，16 kHz PCM WAV）。
- 完整会话能力：自动标题、流式输出、停止、编辑重发、重新生成、重命名、置顶、搜索、导出 Markdown、备份 / 导入、清空。
- 深海暗色与浅色双主题，默认跟随系统；`#/design-system` 组件预览页。
- 安全基线：密钥只存主进程并由 `safeStorage` 加密；`contextIsolation` + `sandbox` + preload 白名单 IPC + 生产 CSP。
- 国内镜像配置（`.npmrc` 与 `electron-builder.yml`），`npm run dist:win` 产出 NSIS 安装包与便携 zip。
- 质量保障：36 个 Vitest 单元测试、UI 边界门禁、真实 Electron + mock API 的端到端冒烟与截图脚本。

### 已知限制

- 安装包未做代码签名，Windows SmartScreen 可能提示。
- 暂未内置自动更新与 DeepSeek 网页端导出 ZIP 的导入；当前提供本应用 JSON 备份的导入导出。
- 界面仅提供简体中文；macOS / Linux 未构建与验证。
