import * as React from 'react'
import { Check, FileText, Globe2, KeyRound, Mic, Sparkles } from 'lucide-react'
import { AUTHOR } from '@shared/constants'
import { Badge, LogoMark } from '@/components/ui'
import { cn } from '@/lib/utils'
import { Brand } from './brand'

const STEPS = [
  { step: 1, label: '欢迎' },
  { step: 2, label: '连接 API' },
  { step: 3, label: '偏好' }
] as const

const HERO_FEATURES = [
  { icon: <Sparkles className="size-4" />, title: '三档思考强度', text: '低 / 高 / 极深随时切换，难题交给更深的推理。' },
  { icon: <Globe2 className="size-4" />, title: '联网搜索与来源引用', text: '深度思考搜索边推理边查资料，回答带可点击的引用角标。' },
  { icon: <FileText className="size-4" />, title: '图片与文档问答', text: '上传 PDF、Office、代码、表格与图片，直接围绕内容提问。' },
  { icon: <Mic className="size-4" />, title: '语音输入与朗读', text: '说一句话就能提问，回答也可以一键朗读。' }
]

interface OnboardingFrameProps {
  step: 1 | 2 | 3
  children: React.ReactNode
}

export function OnboardingFrame({ step, children }: OnboardingFrameProps) {
  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden aurora-bg">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-[-10%] size-[520px] rounded-full bg-glow-1 blur-[120px] animate-aurora" />
        <div className="absolute right-[-8%] top-[18%] size-[460px] rounded-full bg-glow-2 blur-[120px] animate-aurora [animation-delay:-7s]" />
        <div className="absolute bottom-[-24%] left-[32%] size-[540px] rounded-full bg-glow-3 blur-[130px] animate-aurora [animation-delay:-12s]" />
        <div className="absolute inset-0 grid-bg opacity-70 [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
      </div>

      <header className="app-drag relative z-10 flex h-10 shrink-0 items-center justify-between px-5 pt-1">
        <Brand compact showSubtitle={false} />
        <span className="pr-28 text-[11px] font-medium tracking-wide text-muted-soft">
          非官方开源项目 · MIT · v1.0.0
        </span>
      </header>

      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1140px] flex-1 items-center gap-12 px-7 pb-8 pt-2 lg:gap-16 lg:px-10">
        <section className="hidden min-w-0 flex-1 flex-col lg:flex">
          <Badge variant="outline" className="mb-5 w-fit gap-1.5 border-border-strong bg-surface/55 px-2.5 py-1 text-[11px] font-medium text-muted backdrop-blur">
            <span className="size-1.5 rounded-full bg-accent" />
            为 Windows 打造的 DeepSeek API 桌面客户端
          </Badge>
          <h1 className="font-display text-[42px] font-semibold leading-[1.14] tracking-tight text-foreground">
            把 DeepSeek
            <br />
            <span className="bg-gradient-to-r from-primary via-primary to-accent bg-clip-text text-transparent">
              放进你的桌面
            </span>
          </h1>
          <p className="mt-5 max-w-[450px] text-[14.5px] leading-relaxed text-muted">
            填一次 API Key，就能在安静的深海界面里完成深度思考、联网搜索、文件问答与语音对话。
            不用打开浏览器，也不用在十几个标签页里找刚才的回答。
          </p>

          <div className="mt-8 grid max-w-[480px] grid-cols-1 gap-3 sm:grid-cols-2">
            {HERO_FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl border border-border/80 bg-surface/45 p-3.5 backdrop-blur-sm"
              >
                <span className="mb-2 flex size-8 items-center justify-center rounded-xl border border-border bg-surface/80 text-primary shadow-sm">
                  {feature.icon}
                </span>
                <div className="text-[13px] font-semibold text-foreground">{feature.title}</div>
                <div className="mt-1 text-[11.5px] leading-relaxed text-muted">{feature.text}</div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex items-center gap-2 text-[11.5px] text-muted-soft">
            <KeyRound className="size-3.5" aria-hidden="true" />
            API Key 使用系统加密只保存在本机，作者 {AUTHOR}
          </div>
        </section>

        <section className="mx-auto w-full max-w-[540px] shrink-0">
          <div className="rounded-[30px] border border-border-strong/70 bg-surface/85 p-6 shadow-float backdrop-blur-2xl sm:p-8">
            <div className="mb-6 flex items-center gap-1.5">
              {STEPS.map((item, index) => {
                const done = step > item.step
                const active = step === item.step
                return (
                  <React.Fragment key={item.step}>
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          'flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold transition-colors',
                          done && 'border-primary bg-primary text-primary-foreground',
                          active && 'border-primary bg-primary-soft text-primary ring-4 ring-primary/12',
                          !done && !active && 'border-border bg-panel/60 text-muted-soft'
                        )}
                      >
                        {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : item.step}
                      </span>
                      <span
                        className={cn(
                          'whitespace-nowrap text-[12px] font-semibold',
                          active ? 'text-foreground' : done ? 'text-foreground-soft' : 'text-muted-soft'
                        )}
                      >
                        {item.label}
                      </span>
                    </div>
                    {index < STEPS.length - 1 ? (
                      <span
                        className={cn(
                          'mx-1 h-px min-w-3 flex-1 rounded-full transition-colors',
                          step > item.step ? 'bg-primary/60' : 'bg-border'
                        )}
                      />
                    ) : null}
                  </React.Fragment>
                )
              })}
            </div>
            {children}
          </div>
          <div className="mt-4 flex items-center justify-center gap-2 text-center text-[11px] text-muted-soft">
            <LogoMark size={16} />
            DeepSeek Desktop · 作者 {AUTHOR} · 与 DeepSeek 官方无关
          </div>
        </section>
      </main>
    </div>
  )
}
