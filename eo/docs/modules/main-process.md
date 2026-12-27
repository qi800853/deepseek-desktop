# 模块：主进程与 IPC

## 怎么工作
- 入口 `src/main/index.ts`：单实例锁 → `app.whenReady()` → 初始化 `SettingsStore`、权限处理器、IPC 处理器 → `createWindow()`。
- 窗口：1380×900（最小 1040×700），`titleBarStyle: 'hidden'` + Windows `titleBarOverlay` 高 40；渲染层用 `ui:set-resolved-theme` 同步覆盖层与背景色。`webPreferences`：`preload`、`contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`、`webSecurity: true`。
- IPC 通道集中在 `src/shared/ipc.ts`，由 `preload/index.ts` 以 `contextBridge.exposeInMainWorld('deepseekDesktop', api)` 暴露；每个通道在主进程 `registerIpc()` 中注册。
- 设置与密钥（`src/main/settings.ts`）：`userData/settings.json` 保存偏好与 Base64 的 `apiKeyCipher`；`safeStorage.encryptString/decryptString` 加解密；优先使用已保存密钥，其次环境变量 `DEEPSEEK_API_KEY`。`getPublic()` 只返回 `hasApiKey`、`apiKeyMasked` 与 `apiKeySource`。
- API 客户端（`src/main/api.ts`）：`DeepSeekClient` 封装 `GET /models`、`POST /anthropic/v1/messages`（SSE）、`POST /anthropic/v1/files`、`POST /v1/tools/tts`、`POST /v1/tools/asr`。`SseParser`（`src/main/sse.ts`）增量解析 SSE。
- 对话流：`chat:start` 用渲染层预生成的 `streamId` 立即注册 `AbortController`，`runStream()` 把事件经 `chat:event` 逐条发回；收到 `message_stop` 记完成，否则发 `interrupted`；`chat:abort` 触发中止，不再发错误帧。
- 文件导出：`files:save-text` 走原生 `dialog.showSaveDialog` 并写 UTF-8 文件；测试设置 `DEEPSEEK_E2E_SAVE_DIR` 时直接写入该目录。
- 网络与安全：`DEEPSEEK_BASE_URL` 仅主进程读取；`will-navigate`、`setWindowOpenHandler`、`will-attach-webview` 拦截页面内导航 / 新窗口 / webview；外链只允许 `http(s)` 并交给 `shell.openExternal`；权限只放行 `media`、`clipboard-sanitized-write`、`clipboard-read`。

## 为什么这样
- 密钥与网络请求放主进程（D2）：渲染层 XSS 或依赖漏洞拿不到明文 Key，也避开 CORS 与浏览器跨域限制。
- 选 Messages API（D4）：思考、服务端工具、搜索结果与引用是彼此独立的内容块，最贴近网页端的信息层级；SSE 事件可直接映射到界面状态。
- 渲染层预生成 `streamId`：避免主进程先发事件、`invoke` 后返回导致的首包丢失竞态。
- 用原生保存对话框而非 `<a download>`：Electron 下行为更可预期，用户能选择保存位置；测试用环境变量绕过对话框。

## 取舍
- 得到：密钥不落渲染层、无 CORS、错误可结构化回传（IPC 返回 `{ok, value | error}`）、测试可完全离线 mock。
- 付出：所有新系统能力都要改 IPC 三处（shared / preload / main）；流事件靠手动转发，主进程需维护活动流表；不支持渲染层直连第三方 API。

## 会在哪里坏
- `safeStorage` 不可用（极少数无密钥环环境）→ 保存 API Key 返回明确错误，提示改用环境变量；不会降级为明文落盘。
- 代理 / 网络异常 → `verifyKey` 与 `streamMessage` 抛出 `network` 错误并映射为中文提示；流中途断开映射为 `interrupted`，用户可重新生成。
- 主进程或窗口在生成中关闭 → `closed` 与 `before-quit` 中止全部 `AbortController`；持久化中的流式消息在下次启动时由 `healConversation` 标为中断。
- 环境变量 `DEEPSEEK_API_KEY` 存在时，清除本机保存的 Key 会自动回退到环境变量；设置页用 `apiKeySource` 明示来源。
- 自定义 `DEEPSEEK_BASE_URL` 仅用于本地 mock / 自建代理，About 页会显示提示；非 http(s) 值回退到官方地址。

## 答辩记录
| 日期 | 范围 | 讲对 | 漏掉 | 讲错 → 已弄懂 |
|---|---|---|---|---|
