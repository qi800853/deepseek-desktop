# Electron：主进程边界、IPC 白名单与密钥

**何时读**：改 `src/main/`、`src/preload/`、IPC 通道、API Key 存储、外链、CSP 或任何网络请求前。

## 规则
- 渲染窗口 `contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`、`webSecurity: true`——渲染层永远拿不到 Node 能力（来源：Electron 安全清单 / D2）
- 系统能力只经 `src/preload/index.ts` 暴露的 `window.deepseekDesktop`，通道名集中在 `src/shared/ipc.ts`；新增通道必须同时在主进程注册校验与 preload 转发，并更新类型——白名单外不放行
- API Key 只存在主进程 `userData/settings.json`，用 `safeStorage.encryptString` 加密后 Base64 保存；`settings:get` 返回 `hasApiKey` 与掩码，不返回明文；日志、导出、错误对象不得带 Key——泄露即事故（来源：D2）
- 所有 DeepSeek 网络请求在主进程发出：流式对话、模型列表校验、Files 上传、TTS、ASR；渲染层不直连外网 API——避免 CORS 与密钥暴露
- 主进程只允许返回白名单字段；错误信息回传前剥离请求头与 Key；用户可见错误映射为中文可操作提示（401→检查 Key，402→余额不足，429→稍后再试，网络→检查网络）
- 外部链接只经 `shell.openExternal` 打开 `https:` / `http:`；拦截 `will-navigate` 与 `setWindowOpenHandler`，拒绝离开应用页面或打开新 Electron 窗口
- CSP 通过响应头注入：`default-src 'self'`；`connect-src 'self'`（渲染层不直连 API）；`img-src 'self' data: blob: https:`（站点图标/内容图片）；`style-src 'self' 'unsafe-inline'`（Tailwind 与 KaTeX 内联样式）；`script-src 'self'`；开发模式 HMR 例外仅限 dev
- 单实例锁 `app.requestSingleInstanceLock()`；窗口关闭后 macOS 激活重建；Windows 安装包与便携版共用同一 `userData`
- 允许渲染层 `DEEPSEEK_BASE_URL` 仅由主进程环境变量读取（用于本地 mock 与测试），不暴露给页面任意改写——防止被诱导把 Key 发到任意地址

## 门禁
- review 核对：新增 IPC 是否在 `src/shared/ipc.ts`、preload、主进程三处闭环；是否泄漏 `apiKey` 字段
- `npm run test`：`src/main/*.test.ts` 覆盖 safeStorage 封装、流解析、错误映射、请求体构造
- `npm run test:e2e`：真实 Electron 启动，走 mock API 完成向导与一次流式对话
