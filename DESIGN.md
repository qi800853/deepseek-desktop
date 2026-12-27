# DESIGN.md — DeepSeek Desktop 设计系统

> 本文件只放 design token 与它们的理由：任何视觉 / UI 决策前先读它；偏离需用户批准并记入 Decisions Log（只追加）。组件怎么分层见 AGENTS.md「动手前先读」表里 UI 那一行。

## Product Context
- 产品：非官方 DeepSeek API 桌面客户端 ｜ 用户：中文桌面用户、开发者、需要深度思考与联网搜索的人 ｜ 类型：Electron 桌面应用
- Memorable thing：深海极光般安静克制的对话空间——暗色不是纯黑，而是有层次的深海蓝与微光边框

## Aesthetic Direction
- 方向名：「深海夜航」暗色为主，浅色延续 DeepSeek 网页端的蓝白克制；装饰级别：适中；情绪：安静、深邃、可信
- 参考：DeepSeek 网页端的蓝白布局与圆角输入框；暗色层叠用深海蓝阶 + 低饱和极光光晕，不使用高饱和霓虹

## Typography
| 角色 | 字体 | 理由 |
|------|------|------|
| Display | Sora Variable（拉丁）+ 系统中文黑体 | 圆润几何感，标题有辨识度 |
| Body | Manrope Variable（拉丁）+ 系统中文黑体 | 数字与英文清晰，长文不累 |
| Code/Data | JetBrains Mono Variable | 等宽代码块与工具状态 |
- 加载策略：字体文件随包内置（`@fontsource-variable/*`），离线可用；中文回退 `"Microsoft YaHei UI", "PingFang SC", sans-serif`
- 字号阶梯：正文 14–15px 起，辅助 12px / 标题 18 / 页面主标题 30–34 / 欢迎语 28–36

## Color
- 策略：语义 token 统一在 `src/renderer/styles/tokens.css`；暗色为深海蓝阶 + 极光蓝强调，浅色为雾白底 + DeepSeek 蓝强调
- Dark（默认随系统）：bg `#060B18`、surface `#0B1426`、panel `#0F1B33`、border `#1C2B4A`、text `#E8F0FF`、muted `#8FA3C4`、primary `#5B8CFF`、accent `#45D6E8`、user bubble `#2B52D6`
- Light：bg `#F5F8FE`、surface `#FFFFFF`、panel `#EEF3FF`、border `#DCE5F5`、text `#13203A`、muted `#60708C`、primary `#4D6BFE`、accent `#0EA5B7`、user bubble `#4D6BFE`
- 语义色：success `#3DDC97` / `#16A36A`；warn `#FFB454` / `#B45309`；error `#FF6B81` / `#DC2626`
- 暗色模式：默认跟随系统，可手动切 暗色 / 浅色 / 跟随系统；由 `<html data-theme>` + `.dark` 类驱动 Tailwind `dark:` 变体

## Spacing & Layout
- 基准：4px；刻度：4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48；密度：舒适
- 布局：左侧栏 280px（可收起，收起 64px）；对话主列最大宽度 820px 居中；输入框最大宽度 820px
- 圆角分级：sm 8px（标签/按钮内小件）、md 12px（按钮/菜单）、lg 16px（卡片/输入框）、xl 24px（弹层/用户气泡）；对话框 20px
- 阴影：浅色用低透明度冷灰阴影；暗色用 1px 高光边框 + 深色阴影，不用大面积模糊

## Motion
- 策略：克制，只做状态反馈与首屏入场；缓动 ease-out；时长 120 / 200 / 300ms 分档
- 首屏与消息入场 200–300ms 淡入上移；思考/搜索状态用轻微脉冲；尊重 `prefers-reduced-motion`

## Decisions Log
| 日期 | 决策 | 理由 |
|------|------|------|
| 2026-12-27 | 初始系统确立：深海夜航暗色 + 雾白浅色双主题，默认跟随系统 | 用户选定的视觉方向：深海暗色为主，也要支持浅色切换 |
| 2026-12-27 | 字体随包内置，不引外链字体 | 桌面应用离线可用与首屏稳定 |
