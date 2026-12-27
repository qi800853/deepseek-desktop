# 路线图

> 格式见 eo-shared/milestones.md。出口项按先后排，第一个没勾的就是下一件事；eo-archive 在对应 change 归档时勾选。当前阶段同步写在 AGENTS.md。

## 终态
Windows 用户从 GitHub Release 下载安装包或便携版，首次打开跟着向导填入 API Key，即可在桌面里完成带深度思考、联网搜索、链接阅读、文件问答与语音的完整对话；仓库有真实截图、可复现构建与清晰文档，陌生开发者愿意点 star 并转发。

## 泳道
| 泳道 | change | backlog 标签 |
|---|---|---|
| 客户端 | 01 | desktop chat ui api |
| 发布与增长 | 02 03 | release readme growth |

## M1：可运行的桌面聊天（完成）
- 时间：2026-12-27 起
- 验收画面：打开应用，走完三步向导，主界面切换深海暗色/浅色，发送问题后看到思考折叠区、联网搜索来源卡片、带引用的流式回答，并能编辑、重命名、导出与导入会话
- change：01
- 出口：
  - [x] 应用骨架与 Electron 安全基线（contextIsolation、sandbox、preload 白名单、CSP、外链拦截）
  - [x] 首次启动三步向导（欢迎 → API Key 校验 → 模型/思考/联网偏好）
  - [x] 流式对话主链路（thinking、搜索/阅读卡片、引用、标题、停止、错误提示）
  - [x] 模型选择（deepseek-flash / deepseek-v4-pro）与思考深度（关闭 / 低 / 高 / 极深）在界面与请求中生效
  - [x] 会话本地持久化（新建、搜索、重命名、删除、重生成、编辑重发）
  - [x] 附件上传（图片、PDF/Office/文本/表格）与消息内引用
  - [x] 朗读回答（TTS）与语音输入（ASR）
  - [x] 设置与主题（跟随系统 / 深海暗色 / 浅色、API Key 更换、数据导出/导入/清空）
  - [x] 组件预览页与 `npm run check:ui` 门禁通过
  - [x] 单元测试（36 个）与真实 Electron 冒烟测试通过
- 依赖：无

## M2：可发布的 Windows 安装包（完成）
- 验收画面：双击安装包完成安装并启动，或解压便携版双击即用；README 首屏有真实截图与下载按钮
- 出口：
  - [x] 应用图标与安装包/便携版构建成功（`DeepSeek-Desktop-Setup-1.0.1.exe` 119 MB、便携 zip 150 MB）
  - [x] 安装版、便携版与解压目录各跑通一次完整 e2e
  - [x] 真实应用截图产出到 `docs/screenshots/`（10 张：向导、暗色对话、展开思考、思考强度、模型菜单、设置、浅色代码、数学公式、文件问答）
  - [x] 中文主 README + 英文 README、LICENSE、贡献指南、CHANGELOG、CI 工作流
- 依赖：M1

## M3：公开发布与增长（完成）
- 验收画面：公开仓库 `qi800853/deepseek-desktop` 可访问，Release 有 v1.0.1 安装包与校验文件，仓库描述/topics/主页齐全，CI 绿灯
- 出口：
  - [x] 创建公开仓库并推送 `main`，CI 通过（run 52081253137，53 秒）
  - [x] 设置仓库描述（中英混排）、19 个 topics（留 1 空位）、主页为 latest release；Discussions 已开启并建 3 条种子帖；社交预览图素材已备 `build/social-preview.png`（GitHub 无 CLI 接口，实际上传需网页手动操作）
  - [x] 发布 v1.0.0 并更新到 v1.0.1 Release（安装包、便携版、SHA256SUMS.txt 与发布说明）
  - [x] 发布后检查 README 中三个下载链接均返回 HTTP 200
- 依赖：M2

## M4：发布后迭代（未开始）
- 验收画面：v1.1 支持导入 `chat.deepseek.com` 导出的历史对话，并评估自动更新与 macOS / Linux 构建
- 出口：
  - [ ] 评估并接入自动更新
  - [ ] 实现导入 DeepSeek 网页端导出 ZIP
  - [ ] macOS / Linux 构建验证
  - [ ] 英文界面与更多增长素材（社交预览图网页上传、发布分享）
- 依赖：M3
