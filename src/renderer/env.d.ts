/// <reference types="vite/client" />

import type { DeepseekDesktopApi } from '../shared/types'

declare global {
  interface Window {
    deepseekDesktop: DeepseekDesktopApi
  }
}

export {}
