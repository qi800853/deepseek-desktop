# Handbook

> 先看「何时读」列，按需读单篇，不通读。常用篇目已挂在 AGENTS.md「动手前先读」表。
> 通用库本机实际路径：`~/.codebuddy/skills/eo-skills/eo-shared/constraints/`（AGENTS.md 的 eo 块按模板写 `~/.agents/skills/eo-shared/`）。

## 本项目约束（constraints/）
| 篇目 | 管什么 | 何时读 |
|---|---|---|
| [ui.md](constraints/ui.md) | 四层组件目录、Token、组件预览页、UI 门禁 | 写页面、加组件、改样式前 |
| [electron.md](constraints/electron.md) | 主进程边界、IPC 白名单、密钥存储、外链与 CSP | 改主进程、preload、网络请求前 |

## 通用约束（`eo-shared/constraints/`，只引用不复制）
| 篇目 | 本项目怎么用 |
|---|---|
| comments.md | 全部代码；提交前扫新增注释里的溯源标注 |
| commit.md | 每次提交；change 前缀 `[<slug>]`，直改 `fix:` / `ui:` / `doc:` |
| web-ui.md | 写页面、组件、样式前；本项目参数见 constraints/ui.md |

## 环境与部署（deploy/）
| 篇目 | 管什么 | 何时读 |
|---|---|---|
| [local-dev.md](deploy/local-dev.md) | 国内镜像、开发/构建/打包/发布命令、mock 模式 | 首次跑环境、构建、发版前 |
