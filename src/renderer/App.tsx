import * as React from 'react'
import { MotionConfig } from 'motion/react'
import { Button, LogoMark, TooltipProvider } from '@/components/ui'
import { ChatPage } from '@/pages/ChatPage'
import { DesignSystemPage } from '@/pages/DesignSystemPage'
import { OnboardingPage } from '@/pages/OnboardingPage'
import { useAppStore } from '@/stores/appStore'
import { useResolvedTheme } from '@/lib/theme'

function SplashScreen() {
  return (
    <div className="flex h-full w-full items-center justify-center aurora-bg">
      <div className="flex flex-col items-center gap-4 animate-fade-in">
        <div className="relative">
          <div className="absolute inset-0 -z-10 rounded-2xl bg-primary/30 blur-2xl animate-glow-pulse" />
          <LogoMark size={52} />
        </div>
        <div className="text-xs font-medium tracking-[0.2em] text-muted-soft">DEEPSEEK DESKTOP</div>
      </div>
    </div>
  )
}

function FatalScreen({ message }: { message: string }) {
  const init = useAppStore((state) => state.init)
  return (
    <div className="flex h-full w-full items-center justify-center aurora-bg p-8">
      <div className="max-w-md rounded-3xl border border-danger/25 bg-surface/85 p-6 text-center shadow-float backdrop-blur-xl">
        <div className="font-display text-base font-semibold text-foreground">应用启动失败</div>
        <div className="mt-2 break-words text-xs leading-relaxed text-muted">{message}</div>
        <Button size="sm" className="mt-4" onClick={() => void init()}>
          重试
        </Button>
      </div>
    </div>
  )
}

export default function App() {
  const ready = useAppStore((state) => state.ready)
  const fatal = useAppStore((state) => state.fatal)
  const settings = useAppStore((state) => state.settings)
  const info = useAppStore((state) => state.info)
  const init = useAppStore((state) => state.init)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const resolvedTheme = useResolvedTheme(settings?.theme ?? 'system')
  const [hash, setHash] = React.useState(() => window.location.hash)

  React.useEffect(() => {
    void init()
  }, [init])

  React.useEffect(() => {
    const onHashChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  let content: React.ReactNode
  if (hash === '#/design-system') {
    content = (
      <DesignSystemPage
        resolvedTheme={resolvedTheme}
        onToggleTheme={() => void saveSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })}
        onBack={() => {
          window.location.hash = ''
        }}
      />
    )
  } else if (!ready) {
    content = <SplashScreen />
  } else if (fatal || !settings || !info) {
    content = <FatalScreen message={fatal ?? '无法读取应用设置，请重试。'} />
  } else if (!settings.onboarded) {
    content = <OnboardingPage />
  } else {
    content = <ChatPage settings={settings} info={info} resolvedTheme={resolvedTheme} />
  }

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={260} skipDelayDuration={120}>
        {content}
      </TooltipProvider>
    </MotionConfig>
  )
}
