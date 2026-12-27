# DeepSeek Desktop 落地页

`DeepSeek Desktop` 的 GitHub Pages 静态落地页，已通过 `.github/workflows/pages.yml` 发布到：

**https://qi800853.github.io/deepseek-desktop/**

## 本地预览

在仓库根目录执行（任选其一）：

```bash
python -m http.server 4173 -d site
# 或
npx --yes serve site -l 4173
```

浏览器打开 http://127.0.0.1:4173/ 。页面不依赖任何外部字体、CDN 或追踪脚本，断网也能完整显示。

## 文件

```text
site/
├─ index.html            单页：定位、为什么是 API Key 版、能力、三张真截图、定位差异、下载、FAQ
├─ styles.css            全部样式（深海暗色，响应式，无外部依赖）
├─ README.md             本文件
└─ assets/
   ├─ icon.png                 来自 build/icon.png
   ├─ screenshot-main.png      来自 docs/screenshots/01-hero-dark.png
   ├─ screenshot-thinking.png  来自 docs/screenshots/04-thinking.png
   └─ screenshot-light.png     来自 docs/screenshots/08-light-code.png
```

- 三张截图均为真实 Electron 窗口的端到端测试截图，页面已注明对话数据由本地 mock API 生成。
- 下载按钮全部指向 v1.0.1 的 Release 资产（`Setup 1.0.1.exe`、便携 zip、`SHA256SUMS.txt`），没有 v1.0.0 链接。
- 导航里的「定位差异」对应 `#compare` 一节，内容为与 Chatbox 的定位对比；只描述差异，并注明以 Chatbox 官方说明为准。

## 发布方式

- 工作流：`.github/workflows/pages.yml`（push `main` 且改动 `site/**` 或工作流本身时触发，也可手动 `workflow_dispatch`）。
- 仓库 Settings → Pages → Source：**GitHub Actions**。
- 流程：`actions/configure-pages` → `actions/upload-pages-artifact`（`path: site`）→ `actions/deploy-pages`，每次部署生成 `github-pages` 环境记录。

## 待办

- [ ] **截图双份维护**：`site/assets/` 里的三张截图是 `docs/screenshots/` 对应文件的副本（`screenshot-main.png` ← `01-hero-dark.png`、`screenshot-thinking.png` ← `04-thinking.png`、`screenshot-light.png` ← `08-light-code.png`），目前需要手动同步。后续更新截图时需同时覆盖两处，或改成构建脚本拷贝 / 单一来源引用，避免落地页与 README 截图不一致。
- [ ] 截图更新后同步检查首页截图 alt 文案、`og:image`（当前未设置 og:image）与社交预览图 `build/social-preview.png`。
