# 贡献指南

感谢你愿意改进 DeepSeek Desktop。提交 Issue 或 PR 前，请先看下面几件事。

## 开始之前

1. 读 [`AGENTS.md`](AGENTS.md)：项目定位、目录、动手前先读与红线。
2. UI 改动读 [`DESIGN.md`](DESIGN.md) 与 [`eo/handbook/constraints/ui.md`](eo/handbook/constraints/ui.md)：颜色 / 字体 / 间距只能走 token，页面与复合组件不写裸色值和裸原生控件。
3. 主进程、IPC、密钥相关改动读 [`eo/handbook/constraints/electron.md`](eo/handbook/constraints/electron.md)。

## 本地验证

```bash
npm install
npm run check        # typecheck + UI 边界门禁 + 单元测试
npm run build
npm run test:e2e     # 需要图形环境；使用本地 mock API，不消耗真实额度
```

改了界面时请同时运行 `npm run screenshots`，确认真实 Electron 窗口在亮 / 暗两套主题下都正常；不要提交用静态 HTML 或组件预览页冒充的业务截图。

## 提交约定

- 提交信息前缀：`fix:` 修缺陷、`ui:` 界面 / 文案、`doc:` 文档、`[<slug>]` 对应 `eo/changes/<slug>` 的功能改动。
- 一个 PR 聚焦一件事；附带测试或说明验证方式。
- 注释只写代码表达不了的约束，不复述代码，不写流程编号。
- 不提交 `node_modules/`、`out/`、`release/`、`tmp/` 或任何 API Key。

## 好的首个贡献

- 补英文界面与英文文档细节。
- 为真实 API 的边界情况补单元测试或 mock 场景（如搜索失败、`max_tokens`、拒答）。
- 改进 Windows 高对比度 / 小屏布局 / 键盘可达性。
- 报告你遇到的 Bug，并附上复现步骤、系统版本与相关日志（不要包含 API Key）。

## 行为准则

保持友善、就事论事。不冒充官方身份，不在 Issue 中发布他人的密钥或隐私信息。
