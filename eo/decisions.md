# 决策日志（只追加）

- D1 2026-12-27 采用原生 API 客户端，不内嵌 chat.deepseek.com：用户选定；chat.deepseek.com 要账号登录且不接受 API Key，而官方 API 已开放联网搜索、深度思考搜索、阅读链接、文件解析、标题与语音能力，能满足向导填 Key、模型选择与思考强度控制。
- D2 2026-12-27 密钥与网络请求放主进程：safeStorage 加密保存 API Key，渲染层只走 preload 白名单 IPC，窗口开启 contextIsolation/sandbox；减少 XSS 窃取 Key 与 CORS 风险。
- D3 2026-12-27 界面走「深海夜航」暗色为主、浅色延续 DeepSeek 蓝白，默认跟随系统；组件用 Radix 原语 + Tailwind v4 + Lucide + Motion，封装为四层组件，不直接依赖某个成品 UI 套件。
- D4 2026-12-27 对话协议选 Anthropic 兼容 Messages API（`/anthropic/v1/messages`）：流式内容块把思考、服务端工具、搜索结果与引用分得最清楚，官方演示客户端同款，便于还原网页端体验。
- D5 2026-12-27 首发只构建 Windows NSIS 安装包与便携 zip（本机可验证），仓库建在 qi800853/deepseek-desktop，MIT，作者署名清欢。
- D6 2026-12-27 文件导出改走主进程原生保存对话框（`files:save-text`）：`<a download>` 在 Electron 与 Playwright 下不稳定且无法选择保存位置；e2e 用 `DEEPSEEK_E2E_SAVE_DIR` 绕过对话框并校验文件内容。
- D7 2026-12-27 连续思考块在界面上合并为一张 ThinkingCard，工具调用保持独立卡片；存储与回传仍保留原始块边界。
- D8 2026-12-27 首轮请求开启标题；手动重命名写入 `titleLocked` 后不再被 API 标题覆盖；编辑首轮且未锁定时允许重新生成标题。
- D9 2026-12-27 备份只接受本应用导出的 v1 JSON，覆盖式导入前整体校验，不兼容外来格式；DeepSeek 网页端导出 ZIP 导入留到 M4。
- D10 2026-12-27 README 截图全部由 `test:e2e` 的真实 Electron 窗口 + 本地 mock API 生成，并在 README 与实现记录中明确说明数据来源，不伪称真实模型回复。
- D11 2026-12-27 v1.0.0 发布在 `qi800853/deepseek-desktop`（公开，MIT，作者清欢，Release v1.0.0）；社交预览图因 GitHub 无 REST/CLI 接口只备好 `docs/social-preview.png`，待网页手动上传。
- D12 2026-12-27 v1.0.1 修复 `latest_reminder` 契约：真实 API 仅接受 `App` / `Web`，v1.0.0 传 `Windows` 导致首条消息 400；改为 `App`（桌面客户端），星期用中文（星期日…星期六）、语言 `中文`，并在 mock 中按真实 API 规则校验、e2e 断言防回归。
- D13 2026-12-27 站内分发轮：全部对外目标统一为 v1.0.1（不重建 v1.0.0）；topics 13→19 只加 `deepseek-v4` 一个模型词保留 1 空位；Discussions 开启，因 GitHub 无分类 API 先用默认 Ideas / Q&A / General 建 3 条种子帖，中文分类待网页手动建后移动；README 首段补齐 6 关键词且不动徽章；社交预览图重做为 `build/social-preview.png`（1280×640，未上传）；v1.0.1 Release 正文重写。
