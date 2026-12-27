# DeepSeek Desktop — 清欢维护的非官方 DeepSeek 桌面客户端

给中文用户的 Windows 桌面 AI 对话工具：首次打开跟着向导填入 API Key，即可使用深度思考、联网搜索、链接阅读、文件问答与语音。
它只调用 DeepSeek 开放平台 API，不内嵌 chat.deepseek.com，也不代表 DeepSeek 官方。
当前阶段：v1.0.0 已发布（M1–M3 完成，M4 待规划；详见 eo/docs/milestones.md）

## 北极星
> 新用户下载安装包后，不看文档就能在 3 分钟内完成配置并得到一次带思考与联网搜索的完整回答。
1. 首启向导 3 步内完成且 API Key 校验成功
2. 对话主链路稳定：流式思考、联网搜索、引用、Markdown 与文件输入都不掉链子
3. 界面一眼记住：深海暗色与浅色双主题都精致、可读、不拥挤
4. 仓库可被发现与信任：安装包可下载、README 有真实截图、构建可复现

## 目录
| 路径 | 是什么 | 什么时候读 |
|---|---|---|
| `src/main/` | Electron 主进程：窗口、密钥、API 流、文件与语音 | 改系统能力、网络请求前 |
| `src/preload/` | 白名单 IPC 桥与渲染层类型声明 | 加 IPC 前 |
| `src/renderer/` | React 界面（styles / components / pages） | 写界面时 |
| `src/shared/` | 主进程与渲染层共享的类型和常量 | 改请求/响应结构前 |
| `scripts/` | UI 边界门禁、图标生成、截图辅助 | 跑门禁或生成资源前 |
| `tests/` | 单元测试与 Electron 冒烟测试 | 改行为后 |
| `docs/screenshots/` | README 展示截图 | 更新展示时 |
| DESIGN.md | Design Token 唯一来源 | 任何 UI 改动前 |
| eo/ | 设计、决策、调研、手册、变更 | 按下表一跳直达 |

## 动手前先读
| 要做的事 | 先读 |
|---|---|
| 了解系统怎么工作、当前状态 | eo/docs/README.md |
| 写页面、加组件、改样式 | eo/handbook/constraints/ui.md；通用：web-ui |
| 改主进程、IPC、密钥、网络请求 | eo/handbook/constraints/electron.md |
| 编辑任何代码 / 提交 | 通用：comments、commit |
| 查某个设计为什么这么定 | eo/decisions.md |
| 本地起环境、构建、打包发布 | eo/handbook/deploy/local-dev.md |

## 红线（违反即停）
- API Key 只在主进程落盘（safeStorage 加密），渲染层、日志、导出文件不得出现明文——密钥泄露即事故
- 渲染进程禁用 Node 集成并开启 contextIsolation/sandbox，系统能力只走 preload 白名单 IPC——桌面端攻击面红线
- 颜色、字体、间距只在 DESIGN.md 与 tokens.css 定义，页面与复合组件不写裸色值——双主题一致（来源：web-ui）
- 验收与 README 截图必须来自真实运行的 Electron 界面，测试数据只经 mock API 或夹具注入——不拿静态图冒充产品
- 不冒充 DeepSeek 官方：仓库、安装包与界面均标明非官方开源项目——避免误导用户

冲突时以此为准：eo/decisions.md 最新条 > eo/docs > eo/handbook > eo/research

<!-- eo:start -->
## 工作流
- 新需求或改功能用 /eo-change，串起来跑用 /eo-loop，修 bug 用 /eo-fix
- 你说「记下来」时用 /eo-record：决策写 eo/decisions.md，规则写 eo/handbook/constraints/（换到同类项目也成立的进通用库），待办写 eo/backlog.md
- 表里写「通用：x」的，读 ~/.agents/skills/eo-shared/constraints/x.md；本项目用到哪些见 eo/handbook/INDEX.md
- 多处或多步改动守三条变更卫生（详见 ~/.agents/skills/eo-shared/change-hygiene.md）：共享事实源前置抽唯一定义 / 同构对称路径同步闭环 / 跨批合流复核「上游新输出→下游状态输入」
- 长任务收尾按四条汇报：做了什么 / 为什么 / 产出在哪 / 遇到的问题
<!-- eo:end -->
