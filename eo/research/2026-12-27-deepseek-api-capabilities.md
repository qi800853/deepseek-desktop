# DeepSeek API 能力与参考实现调研（2026-12-27）

> 调研快照，写完不改。来源：https://api-docs.deepseek.com/zh-cn/ 与 https://github.com/deepseek-ai/chat-demo（MIT）。

## 结论
1. **chat.deepseek.com 与开放平台是两套鉴权**：网页端要手机/密码/Apple 登录，不接受 API Key；本机浏览器访问 `chat.deepseek.com` 会 302 到 `/sign_in`。因此“填 API Key 即可用”的产品只能走开放平台 API。
2. **官方 API 已提供与网页端一致的 Chatbot 能力**（2026-12-14 更新）：联网搜索、深度思考搜索、阅读链接、文件解析、用户元信息标记、会话标题、TTS、ASR、安全审核。全部可在 Messages API（`POST /anthropic/v1/messages`）中调用，`deepseek-flash` 为推荐模型。
3. **模型**：`deepseek-flash`（DeepSeek-V4.1-Flash-1214，支持图像理解，上下文 1M，输出最大 384K）、`deepseek-v4-pro`（DeepSeek-V4-Pro-0813，不支持图片）。`deepseek-chat` / `deepseek-reasoner` 旧名已废弃。base_url：OpenAI `https://api.deepseek.com`，Anthropic `https://api.deepseek.com/anthropic`。
4. **思考控制**（Anthropic Messages 格式）：`thinking: {type: "enabled" | "disabled"}`；强度用 `output_config: {effort: "low" | "high" | "max"}`（兼容别名 minimal→low、medium/xhigh→high、ultra→max、none 关闭）。默认开启、默认 high。`thinking.type` 显式设置优先于 effort。思考模式 `temperature` 无效。
5. **联网工具**：`tools: [{type:"deepseek_web_search", name:"deepseek_web_search"}, {type:"deepseek_read_url", name:"deepseek_read_url"}]`。关闭思考时模型按需搜索并附引用；开启思考时升级为“深度思考搜索”（多步搜索、打开网页、页内查找，最多约 20 次工具调用）。只声明 `deepseek_read_url` 时阅读末尾用户消息中的链接。服务端工具调用本身不计费，只计模型 token（2026-11-18 起），Search/Fetch 独立 API 另计费。
6. **Messages 流式事件**：`message_start` → 每个块 `content_block_start` / `content_block_delta` / `content_block_stop`（`thinking_delta`、`signature_delta`、`text_delta`、`citations_delta`；工具块在 start 一次给全）→ `message_delta`（`stop_reason`、`title`、累计 `usage`）→ `message_stop`。多轮需原样回传 assistant 内容块（保留 `kind`、`signature`），`read_link` 结果带 `signature` 用于恢复网页上下文。
7. **文件**：`POST /files` 或 `/anthropic/v1/files`，`purpose` 必须排在 `file` 字段前：`text_recognition`（PDF/Word/PPT 纯文本，按页计费）、`rich_layout_recognition`（带图版面，按页计费）、`user_data`（txt/md/csv/json/代码/xlsx/xls/epub，免费）。图片不传 purpose 直接上传；引用时 `image` 块需带 `anthropic-beta: files-api-2025-04-14`。单请求最多 20 个文档，文档文字合计 ≤ 8 MiB。
8. **标题**：`title: {enabled: true}` 仅在会话首次请求开启；流式标题在最后一个 chunk 的 `delta.title`。不计费。
9. **TTS**：`POST https://api.deepseek.com/v1/tools/tts`，JSON `{text, voice_id?: "stella"|"tide", format?: "wav"|"pcm", filter_markdown?: true}`，返回音频流；文本最多 10,000 计费字符。**ASR**：`POST https://api.deepseek.com/v1/tools/asr`，multipart `file` 为 16-bit PCM WAV 或 Ogg Opus，≤ 8 MiB、≤ 120 秒，返回 `{request_id, text, duration_ms}`。
10. **错误**：非 2xx 返回 `{error: {message, type, ...}}`；流中也可能发 error 帧；常见 400 / 401 / 402 / 422 / 429 / 503。
11. **官方演示客户端** `deepseek-ai/chat-demo`（MIT）：React 18 + Rspack + Zustand + IndexedDB + CSS Modules，约 2 万行；覆盖全部 Chatbot 能力、历史导入导出、TTS/ASR、亮暗主题；默认走 Anthropic Messages API。可作为协议字段与边界处理的参考，但非 Electron、无模型选择/思考强度控制。许可证要求保留版权与许可声明（若复用代码）。
12. **视觉参考**：未登录时 chat.deepseek.com 只显示登录页；官方 demo 在 `https://cdn.deepseek.com/chat-demo` 展示了网页端同款布局：左侧栏 + 居中欢迎语 + 圆角输入框 + 深度思考/智能搜索开关 + 设置弹窗。用户选定视觉为“深海暗色为主，支持浅色，默认跟随系统”。

## 对设计的直接影响
- 协议层选 Messages API（流式块结构清晰，官方 demo 同款）；模型与思考强度用 `thinking` + `output_config.effort` 组合。
- 请求统一从主进程发出；图片 / 文档用 Files API 先上传拿 `file_id`；语音用主进程调 TTS/ASR。
- 设置向导要校验 Key（`GET /models`，不产生费用）；错误映射要覆盖 401/402/429/网络/流中断。
