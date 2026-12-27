# 本地环境、构建与发布

## 环境
- Windows 11 + Node.js 22+（开发时 26）+ npm 11；项目使用 npm，不依赖 pnpm
- Electron 与 electron-builder 二进制走国内镜像（`.npmrc` 与 `electron-builder.yml` 双写）：
  - `electron_mirror=https://npmmirror.com/mirrors/electron/`
  - `electron_builder_binaries_mirror=https://npmmirror.com/mirrors/electron-builder-binaries/`
  - npm 11 会对 `electron_mirror` 等未知配置打 warn，但 `@electron/get` 仍会读取；不要删 `.npmrc`
- 运行时 API 地址默认 `https://api.deepseek.com`；测试 / 截图时设 `DEEPSEEK_BASE_URL=http://127.0.0.1:<port>` 指向本地 mock（主进程读取）

## 命令
| 命令 | 作用 |
|---|---|
| `npm install` | 安装依赖并下载 Electron（走国内镜像） |
| `npm run dev` | electron-vite 开发模式（渲染层 HMR） |
| `npm run typecheck` | 主进程、preload、渲染层与测试 TypeScript 检查 |
| `npm run lint` | oxlint 检查 |
| `npm run test` | Vitest 单元测试（4 个文件 / 36 个用例） |
| `npm run check` | `typecheck` + `check:ui` + `test` |
| `npm run check:ui` | 扫 UI 四层边界、裸控件、裸色值与非语义颜色类 |
| `npm run build` | 构建到 `out/`（生产 HTML 注入 CSP） |
| `npm run test:e2e` | 启动构建后的 Electron，对接本地 mock API 做完整冒烟（约 35 秒） |
| `npm run screenshots` | 生成 `docs/screenshots/*.png`（真实 Electron 窗口 + mock 数据） |
| `npm run dist:win` | 生成 NSIS 安装包与便携 zip 到 `release/` |
| `npm run icon` | 从 `build/icon.svg` 生成 `build/icon.png`、`icon.ico` 与各尺寸 PNG |

## 测试钩子
- `DEEPSEEK_USER_DATA`：覆盖 Electron `userData`，e2e 用临时目录隔离设置、密钥与 IndexedDB。
- `DEEPSEEK_E2E_SAVE_DIR`：导出文件直接写入该目录，跳过系统保存对话框；仅 e2e 使用。
- `DEEPSEEK_E2E_EXECUTABLE`：让 e2e 启动打包后的可执行文件（如 `release/win-unpacked/DeepSeek Desktop.exe`），默认启动仓库构建。
- `DEEPSEEK_BASE_URL`：指向 `tests/mock/deepseek-server.mjs`；mock 不校验真实账号，只在 Key 符合 `sk-` 形态且不含 `invalid` 时放行。

## 打包与发布记录
- 产物：`release/DeepSeek-Desktop-Setup-1.0.0.exe`（NSIS x64）、`release/DeepSeek-Desktop-1.0.0-win-x64-portable.zip`、`release/SHA256SUMS.txt`。
- 三种形态均已跑通完整 e2e：`release/win-unpacked`、解压后的便携 zip、NSIS 静默安装目录（`/S /D=<dir>`）。
- 静默安装后 NSIS 的 `runAfterFinish` 会自动拉起应用；验证卸载前需先结束该进程。卸载后快捷方式、注册表项与程序文件移除，安装目录可能短暂留下空目录。
- 发布命令：
  1. `npm run check && npm run lint && npm run build` 全绿
  2. `npm run dist:win`，再对 `win-unpacked` / 便携 zip / 安装版各跑一次完整 e2e
  3. `git tag` 不需要手打；`gh release create v1.0.0 release/DeepSeek-Desktop-Setup-1.0.0.exe release/DeepSeek-Desktop-1.0.0-win-x64-portable.zip release/SHA256SUMS.txt --title "DeepSeek Desktop v1.0.0" --notes-file <notes> --latest`
  4. `gh repo edit qi800853/deepseek-desktop --homepage <release url> --add-topic ...`
- 社交预览图已备 `docs/social-preview.png`（1280×640）；GitHub 目前没有设置它的 REST/CLI 接口，需在仓库 Settings 网页手动上传（v1.0.0 发布时未上传）。

## 测试与截图
- mock API：`tests/mock/deepseek-server.mjs` 模拟 `GET /models`、`POST /anthropic/v1/messages` 流式事件（思考 / 搜索卡片 / 引用 / 正文 / 标题）、`/anthropic/v1/files`、`/v1/tools/tts` 与 `/v1/tools/asr`
- 截图脚本通过 Playwright `_electron.launch` 启动真实应用；窗口按屏幕可用区域调整，当前开发机截图为 1442×1002 @1.25x（1802×1252 像素）
- 截图禁止用静态 HTML 或组件预览页冒充；数据只从 mock API 进入
