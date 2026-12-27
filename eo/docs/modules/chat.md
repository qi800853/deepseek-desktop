# 模块：对话、附件与本地数据

## 怎么工作
- 数据模型（`src/shared/types.ts`）：`Conversation { id, title, titleLocked?, pinned?, model, thinking, webSearch, messages }`；消息为 `UserMessage`（文本 + `Attachment[]`）或 `AssistantMessage`（`blocks[]`、`status`、`stopReason`、`usage`、`error`）。内容块含 `thinking`、`server_tool_use`、`web_search_tool_result`、`web_fetch_tool_result`、`text`。
- 请求构造（`src/shared/chat.ts`）：`buildRequestMessages(messages, reminder)` 只保留「用户 + 可用回答」成对轮次，最后一条未回答的用户消息作为本轮提问，`latest_reminder` 插在最后一条用户消息前；历史只回传 `text` 与带 `signature` 的 `read_link` 调用 / 结果，丢弃思考与搜索结果。`buildMessageRequestBody(payload)` 组装 `thinking`、`output_config.effort`、`tools`、`safety_check`、`title`、`stream: true`。
- 流事件：`applyStreamEvent(reply, event, now, blockIndexes)` 把 SSE 事件合并进内容块；`finishAssistant()` 收尾（`refusal` 映射为 `refused`）；`buildReplyView()` 生成展示用 Markdown（引用渲染成 `[n](citation://n)`）、来源注册表、纯文本、思考耗时。
- 会话状态（`src/renderer/stores/chatStore.ts`）：Zustand 管理会话列表、`activeId`、`draft`、`editTarget`、`streams` 映射；`sendMessage` / `regenerate` 立即写入用户消息与占位 assistant，再调用 `chat:start`；`applyEvent` 消费 `chat:event`，流式期间每 400 ms 防抖写 IndexedDB，结束 / 出错 / 停止时立即落盘。
- 编辑与重生成：`startEdit` 把原提问放进 `draft` 并标记 `editTarget`；重发时从该消息处截断后追加新提问。`regenerate` 删除目标 assistant 及之后的全部消息，以同一配置重新请求。
- 持久化（`src/renderer/lib/storage.ts`）：IndexedDB `deepseek-desktop` 的 `conversations` store；启动时丢弃空会话、修复上一次残留的 `streaming` 状态。备份为 `{app, version: 1, exportedAt, conversations}`，导入前逐条校验格式，任意损坏整体拒绝并覆盖写入。
- 附件（`src/renderer/lib/attachments.ts`）：图片在渲染层压到最长边 1600（PNG/WebP 保留透明转 WebP，JPEG 转 JPEG，GIF 原样）后不带 `purpose` 上传；文档按扩展名选择 `text_recognition`（PDF/DOC/DOCX/PPT/PPTX）或 `user_data`（文本/代码/表格/EPUB）；`files:upload` 返回 `file_id` 后替换进消息内容块。单条消息最多 6 个附件。（`rich_layout_recognition` 已在协议类型中预留，当前界面未使用。）
- 语音：`src/renderer/lib/audio.ts` 把录音经 `AudioContext` 解码、`OfflineAudioContext` 重采样为 16 kHz 单声道 16-bit WAV；ASR 结果追加到输入框。TTS 在消息操作区按需调用并播放 WAV。

## 为什么这样
- 历史只回传正文与 `read_link` 签名（D4 / 官方文档多轮规则）：避免思考 token 与搜索卡片重复进入上下文，同时让模型在后续轮次仍能引用已读网页。
- 展示数据与请求数据同源但不同形：本地保存全部块用于还原界面，请求时再裁剪，界面与协议互不污染。
- 编辑重发用截断 + 追加而非并行分支：实现简单、上下文可预测；对大多数桌面对话足够。
- 备份只认本应用 v1 JSON：可校验、可拒绝、不会把外来文件误当会话数据。

## 取舍
- 得到：完整的块级还原、引用来源与纯文本视图；可离线单测的纯函数核心；本地数据不依赖后端。
- 付出：会话消息与附件预览都存 IndexedDB，长期大量图片会话会占用较多配额；编辑重发会丢弃原消息之后的回答（无分支切换）。

## 会在哪里坏
- 未知内容块类型（如客户端 `tool_use`）→ `applyStreamEvent` 忽略，不进入本地消息；不会破坏后续块映射。
- 没有 `signature` 的 `read_link` → 历史回传时整对丢弃，网页不会拼回上下文，但正文仍可用。
- 同一文本块的多个引用 → 全部角标追加在块尾（按来源编号升序）；真实 API 已在引用处分块，因此与网页端位置一致。
- 流中断 / 上次生成未收尾 → 占位消息标为 `error` 并显示「生成中断」，可点击重新生成；不会在下次启动后永远停在加载态。
- 附件上传失败 → 卡片标红并提示「上传失败，移除后重试」，不进入请求（只发送 `fileId` 已就绪的附件）。
- Pro 模型携带图片 → 输入区提前提示并禁用发送（`isImageBlockSupported`），避免 400。
- IndexedDB 不可用或配额耗尽 → `init` 捕获异常，提示 `loadError` 并回退到内存中的新会话；持久化失败不阻断当前对话。
- IndexedDB 中的旧数据字段缺失 → `parseBackup` 拒绝外来备份；启动读取时按当前代码字段直接使用，损坏记录会在 `healConversation` 或渲染时暴露。

## 答辩记录
| 日期 | 范围 | 讲对 | 漏掉 | 讲错 → 已弄懂 |
|---|---|---|---|---|
