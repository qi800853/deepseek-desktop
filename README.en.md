<div align="center">

<img src="build/icon.png" width="104" alt="DeepSeek Desktop icon" />

# DeepSeek Desktop

**Put DeepSeek on your desktop.** An unofficial, open-source DeepSeek API client for Windows, built by 清欢 (Qinghuan).

[![Release](https://img.shields.io/github/v/release/qi800853/deepseek-desktop?style=flat-square&color=4d6bfe&label=release)](https://github.com/qi800853/deepseek-desktop/releases/latest)
[![CI](https://github.com/qi800853/deepseek-desktop/actions/workflows/ci.yml/badge.svg)](https://github.com/qi800853/deepseek-desktop/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-4d6bfe?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-45d6e8?style=flat-square)](#download)

[简体中文](README.md) · [English](README.en.md)

</div>

> [!IMPORTANT]
> This is an **unofficial** open-source project maintained by 清欢. It is not affiliated with, endorsed by, or connected to DeepSeek. It only calls the DeepSeek Open Platform API with your own API key; it does not embed `chat.deepseek.com`.

<p align="center">
  <img src="docs/screenshots/01-hero-dark.png" alt="DeepSeek Desktop dark theme: deep thinking, web search source cards and a cited answer" width="100%" />
</p>

## Why this app

`chat.deepseek.com` requires an account login and does not accept API keys, while the DeepSeek API now ships the same chatbot capabilities as the web app: web search, search-while-thinking, link reading, file parsing, conversation titles, TTS/ASR and safety checks.

DeepSeek Desktop wraps those capabilities in a calm, polished, build-it-yourself Windows desktop client:

- **Three-step onboarding** — paste your API key, verify it with `GET /models`, and store it encrypted with Electron `safeStorage` (Windows DPAPI).
- **Models and thinking effort** — `deepseek-flash` or `deepseek-v4-pro`; thinking off / low / high / max.
- **Web tools that feel native** — search source cards with favicons and snippets, clickable inline citations, deep-search and link-reading cards.
- **Files and images** — PDF, Word, PowerPoint, plain text, code, spreadsheets, EPUB and images uploaded through the Files API and referenced by `file_id`.
- **Voice** — microphone recording converted to 16 kHz PCM WAV for ASR; one-click read-aloud with two voices.
- **Complete conversation flow** — streaming replies, stop, edit & resend, regenerate, auto titles, rename, pin, search, export to Markdown, backup/import, clear all.
- **Deep-sea dark + light themes** — follows the system by default, instant switching, original design tokens.
- **Local first** — chats live in IndexedDB; the API key never leaves the Electron main process.

## Screenshots

Captured from the real Electron window by `tests/e2e/run.mjs --screenshots`. Conversation content is produced by the local mock API in `tests/mock/deepseek-server.mjs`; no real API quota is consumed.

| Onboarding | Preferences |
| --- | --- |
| <img src="docs/screenshots/02-onboarding.png" alt="Onboarding step 1" width="100%"> | <img src="docs/screenshots/03-onboarding-preferences.png" alt="Onboarding step 3: default model, thinking effort, web search and theme" width="100%"> |
| **Thinking process** | **Thinking effort menu** |
| <img src="docs/screenshots/04-thinking.png" alt="Expanded thinking process" width="100%"> | <img src="docs/screenshots/05-thinking-levels.png" alt="Thinking effort menu" width="100%"> |
| **Light theme and code highlighting** | **Settings** |
| <img src="docs/screenshots/08-light-code.png" alt="Light theme with TypeScript code highlighting" width="100%"> | <img src="docs/screenshots/07-settings.png" alt="Settings dialog" width="100%"> |

More screenshots (model menu, KaTeX math, file Q&A) are in [`docs/screenshots/`](docs/screenshots/).

## Download

Get the latest build from [Releases](https://github.com/qi800853/deepseek-desktop/releases/latest):

| Asset | Best for | Notes |
| --- | --- | --- |
| [`DeepSeek-Desktop-Setup-1.0.0.exe`](https://github.com/qi800853/deepseek-desktop/releases/latest/download/DeepSeek-Desktop-Setup-1.0.0.exe) | Most users | NSIS installer, custom install directory, desktop and Start Menu shortcuts |
| [`DeepSeek-Desktop-1.0.0-win-x64-portable.zip`](https://github.com/qi800853/deepseek-desktop/releases/latest/download/DeepSeek-Desktop-1.0.0-win-x64-portable.zip) | No installation needed | Unzip and run `DeepSeek Desktop.exe`; user data still lives in `%APPDATA%` |

- Requirements: Windows 10 / 11 x64.
- Checksums: [`SHA256SUMS.txt`](https://github.com/qi800853/deepseek-desktop/releases/latest/download/SHA256SUMS.txt).
- The build is **not code-signed**, so SmartScreen may show a warning on first launch. Choose “More info → Run anyway”, or build from source.
- API usage is billed to your own DeepSeek Open Platform account. The app itself is free and sends your key only to the API origin you configure (default `https://api.deepseek.com`).

## Development

Requirements: Node.js 22+ (developed on Node 26), npm 11. The repository ships with China-friendly mirrors in `.npmrc` and `electron-builder.yml` (`npmmirror` for npm, Electron binaries and electron-builder binaries).

```bash
git clone https://github.com/qi800853/deepseek-desktop.git
cd deepseek-desktop
npm install
npm run dev          # electron-vite dev server with HMR
npm run build        # build into out/
npm run dist:win     # NSIS installer + portable zip into release/
```

| Command | What it does |
| --- | --- |
| `npm run check` | TypeScript + UI boundary gate + 36 Vitest unit tests |
| `npm run test:e2e` | Launches the built Electron app against a local mock API |
| `npm run screenshots` | Re-captures all README screenshots from the real app |
| `npm run lint` | oxlint |
| `npm run icon` | Regenerates PNG/ICO icons from `build/icon.svg` |

Environment variables: `DEEPSEEK_API_KEY` (optional, never written to settings), `DEEPSEEK_BASE_URL` (custom API origin / mock), `DEEPSEEK_USER_DATA` (isolated Electron user data for tests), `DEEPSEEK_E2E_SAVE_DIR` (test-only export target).

## Architecture and security

```mermaid
flowchart LR
  UI["React renderer<br/>tokens + 4-layer components"] -->|"window.deepseekDesktop (whitelisted IPC)"| PRE["preload<br/>contextBridge"]
  PRE --> MAIN["Electron main process"]
  MAIN -->|"Messages / Files / TTS / ASR"| API["api.deepseek.com or DEEPSEEK_BASE_URL"]
  UI --> IDB[("IndexedDB: conversations")]
  MAIN --> CFG[("userData/settings.json<br/>API key encrypted with safeStorage")]
```

- `contextIsolation` and `sandbox` are enabled; `nodeIntegration` is disabled. The renderer only reaches system features through the preload whitelist.
- The API key stays in the main process. It is encrypted with `safeStorage` (DPAPI on Windows), never returned in plaintext, and excluded from backups, logs and error objects.
- Production builds inject a strict CSP (`default-src 'self'`, `script-src 'self'`, `connect-src 'self'`); the renderer never calls the API directly.
- External links are restricted to `http:` / `https:` and opened via `shell.openExternal`; in-app navigation, new windows and `webview` are blocked.
- Conversations, attachment previews and drafts never leave your machine except as part of the requests you send to DeepSeek.

## Contributing

Issues, pull requests and stars are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`AGENTS.md`](AGENTS.md) first. UI copy is Simplified Chinese for now; English localization is a great first contribution.

## Disclaimer

This is an unofficial project. “DeepSeek” is used only to describe the API service being called. The icon and visual design are original. You are responsible for API costs, content and compliance with the [DeepSeek Open Platform Terms of Service](https://cdn.deepseek.com/policies/zh-CN/deepseek-open-platform-terms-of-service.html). The software is provided “as is” under the MIT License.

## License

[MIT](LICENSE) © 2026 [清欢](https://github.com/qi800853)
