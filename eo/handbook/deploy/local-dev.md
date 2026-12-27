# 本地环境、构建与发布

## 环境
- Windows 11 + Node.js 26 + npm 11；项目使用 npm，不依赖 pnpm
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
| `npm run typecheck` | 主进程、preload、渲染层 TypeScript 检查 |
| `npm run lint` | ESLint 检查 |
| `npm run test` | Vitest 单元测试 |
| `npm run check:ui` | 扫 UI 四层边界与裸色值 |
| `npm run build` | 构建到 `out/` |
| `npm run test:e2e` | 启动构建后的 Electron，对接本地 mock API 做冒烟与截图 |
| `npm run screenshots` | 生成 `docs/screenshots/*.png`（需先 build） |
| `npm run dist:win` | 生成 NSIS 安装包与便携 zip 到 `release/` |
| `npm run release:notes` | 打印发布检查清单 |

## 打包产物
- `release/DeepSeek-Desktop-Setup-<version>.exe`（NSIS，按用户安装，可选目录）
- `release/DeepSeek-Desktop-<version>-win-x64-portable.zip`（解压即用）
- 图标由 `scripts/build-icon.mjs` 从 `build/icon.svg` 生成 `build/icon.png` 与 `build/icon.ico`

## 发布（仅维护者）
1. 确认 `npm run typecheck && npm run lint && npm run test && npm run check:ui && npm run build` 全绿
2. `npm run dist:win`，双击安装包与解压便携版各启动一次
3. `gh repo create qi800853/deepseek-desktop --public --source=. --remote=origin` 后推送 `main`
4. `gh release create v<version> release/*.exe release/*.zip --title ... --notes-file ...`
5. 仓库设置描述、topics、主页与社交预览图；README 徽章指向 release 与 CI

## 测试与截图
- mock API 由 `tests/mock/deepseek-server.mjs` 提供，模拟 `/models`、`/anthropic/v1/messages` 流式事件（thinking / 搜索卡片 / 引用 / 正文）、`/anthropic/v1/files`、`/v1/tools/tts` 与 `/v1/tools/asr`
- 截图脚本通过 Playwright `_electron.launch` 启动真实应用，设置临时 `userData` 与 `DEEPSEEK_BASE_URL`，按真实流程走完向导、聊天、设置
- 截图禁止用静态 HTML 或组件预览页冒充；数据只从 mock API 进入
