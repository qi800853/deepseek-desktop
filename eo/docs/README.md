# DeepSeek Desktop：系统总览

> 只写系统**现在**是什么样。过程留在 eo/changes/，理由留在 eo/decisions.md。

## 怎么工作
Electron 主进程负责窗口、密钥、DeepSeek API 请求、本地文件导出与系统对话框；渲染层是 React 界面，经 preload 白名单 IPC 调用主进程。对话使用 Anthropic 兼容 Messages API 的流式事件，渲染层把内容块还原为思考、联网搜索 / 阅读链接卡片、引用与正文；会话与消息存 IndexedDB，设置与 API Key 存 `userData`（Key 用 safeStorage 加密）。非官方开源项目，只调用 DeepSeek 开放平台 API。

```mermaid
flowchart LR
  UI[React 渲染层] -->|window.deepseekDesktop| IPC[preload 白名单 IPC]
  IPC --> MAIN[Electron 主进程]
  MAIN -->|Messages / Files / TTS / ASR| API[api.deepseek.com]
  UI --> IDB[(IndexedDB 会话)]
  MAIN --> CFG[(userData 设置 + 加密 Key)]
  MAIN --> EXT[系统浏览器打开外链]
```

## 模块
| 模块 | 一句话 | 详细 |
|---|---|---|
| 主进程与 IPC | 窗口、密钥存储、API 流、文件上传、TTS/ASR 与保存对话框 | [modules/main-process.md](modules/main-process.md) |
| 对话与数据 | 请求构造、流事件合并、引用视图、会话存储、附件与备份 | [modules/chat.md](modules/chat.md) |
| 界面系统 | Token、四层组件、双主题、向导、聊天页与组件预览页 | [modules/ui.md](modules/ui.md) |

## 现在到哪
v1.0.0 已公开发布到 [qi800853/deepseek-desktop](https://github.com/qi800853/deepseek-desktop)，Release 含 Windows 安装包、便携 zip 与 SHA256SUMS.txt；CI 通过，四种形态（开发构建、解压目录、便携 zip、NSIS 安装）均跑通完整 e2e。M1–M3 完成，M4 待规划；下一个要拍板的点：是否投入自动更新、导入 DeepSeek 网页端导出 ZIP、macOS / Linux 构建与英文界面。
