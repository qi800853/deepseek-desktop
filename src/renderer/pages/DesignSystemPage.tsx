import * as React from 'react'
import {
  ArrowLeft,
  Check,
  Cpu,
  Globe2,
  KeyRound,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
  TriangleAlert
} from 'lucide-react'
import type { ResolvedTheme } from '@shared/constants'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Input,
  LogoMark,
  ScrollArea,
  SegmentedControl,
  Separator,
  Spinner,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@/components/ui'

interface DesignSystemPageProps {
  resolvedTheme: ResolvedTheme
  onToggleTheme: () => void
  onBack: () => void
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-surface/70 p-5 shadow-card backdrop-blur-xl">
      <div className="mb-4 flex flex-wrap items-baseline gap-2">
        <h2 className="font-display text-sm font-semibold text-foreground">{title}</h2>
        {hint ? <span className="text-[11.5px] text-muted-soft">{hint}</span> : null}
      </div>
      {children}
    </section>
  )
}

export function DesignSystemPage({ resolvedTheme, onToggleTheme, onBack }: DesignSystemPageProps) {
  const [switchOn, setSwitchOn] = React.useState(true)
  const [segment, setSegment] = React.useState<'low' | 'high' | 'max'>('high')
  const [tab, setTab] = React.useState('appearance')
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [alertOpen, setAlertOpen] = React.useState(false)
  const [model, setModel] = React.useState('flash')

  return (
    <div className="h-full overflow-y-auto aurora-bg">
      <div className="mx-auto max-w-5xl px-6 py-8 md:px-8">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge variant="outline" className="mb-3 bg-surface/60">
              Design System · 第 1 层组件预览
            </Badge>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">组件预览</h1>
            <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted">
              用来验证原子组件与变体在亮 / 暗两套主题下的对比度与状态；这里只证明组件本身，业务页面验收走真实对话路由。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onToggleTheme}>
              {resolvedTheme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
              切换到{resolvedTheme === 'dark' ? '浅色' : '深海暗色'}
            </Button>
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="size-3.5" />
              返回应用
            </Button>
          </div>
        </header>

        <div className="flex flex-col gap-5">
          <Panel title="Logo 与品牌" hint="原创对话气泡 + 海波标记，全部走语义 token">
            <div className="flex flex-wrap items-center gap-6">
              <LogoMark size={64} title="DeepSeek Desktop" />
              <LogoMark size={40} />
              <LogoMark size={28} />
              <LogoMark size={18} />
              <Separator orientation="vertical" className="h-12" />
              <div className="leading-tight">
                <div className="font-display text-[17px] font-semibold tracking-tight text-foreground">DeepSeek Desktop</div>
                <div className="mt-1 text-[11px] font-medium tracking-[0.08em] text-muted-soft">清欢 · 非官方开源客户端</div>
              </div>
            </div>
          </Panel>

          <Panel title="Button" hint="variant × size；loading 与 disabled 状态">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button>默认按钮</Button>
              <Button variant="secondary">次要按钮</Button>
              <Button variant="outline">描边按钮</Button>
              <Button variant="ghost">幽灵按钮</Button>
              <Button variant="subtle">
                <Check className="size-4" />
                浅底按钮
              </Button>
              <Button variant="glass">玻璃按钮</Button>
              <Button variant="danger">
                <Trash2 className="size-4" />
                危险操作
              </Button>
              <Button variant="ghost-danger">移除密钥</Button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <Button size="sm">小号</Button>
              <Button size="default">默认</Button>
              <Button size="lg">大号按钮</Button>
              <Button size="pill">
                <Globe2 className="size-3.5" />
                胶囊按钮
              </Button>
              <Button size="icon" aria-label="新增">
                <Plus className="size-4" />
              </Button>
              <Button variant="secondary" size="icon-sm" aria-label="搜索">
                <Search className="size-4" />
              </Button>
              <Button loading>加载中</Button>
              <Button variant="secondary" loading>
                验证中
              </Button>
              <Button disabled>不可用</Button>
            </div>
          </Panel>

          <Panel title="Badge" hint="语义色与尺寸">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>推荐</Badge>
              <Badge variant="accent">联网</Badge>
              <Badge variant="neutral">Flash</Badge>
              <Badge variant="outline">MIT</Badge>
              <Badge variant="success">可用</Badge>
              <Badge variant="warning">警告</Badge>
              <Badge variant="danger">失败</Badge>
              <Badge size="sm">小号标签</Badge>
              <Badge variant="outline" className="gap-1.5 bg-surface/60">
                <KeyRound className="size-3" />
                已加密
              </Badge>
            </div>
          </Panel>

          <Panel title="Input 与 Textarea" hint="默认、错误、禁用与带图标">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2.5">
                <Input placeholder="默认输入框" aria-label="默认输入框" />
                <Input placeholder="带图标的搜索框" aria-label="搜索" className="pl-9" />
                <Input placeholder="sk-••••••••" aria-invalid="true" aria-label="错误输入框" className="font-mono" />
                <Input placeholder="禁用状态" disabled aria-label="禁用输入框" />
              </div>
              <div className="space-y-2.5">
                <Textarea rows={4} placeholder="多行输入框：写下你的问题…" aria-label="多行输入框" />
                <div className="flex items-center gap-2 text-xs text-muted">
                  <TriangleAlert className="size-3.5 text-warn" />
                  错误提示文字使用 warn / danger 语义色
                </div>
              </div>
            </div>
          </Panel>

          <Panel title="Switch 与 SegmentedControl" hint="受控状态">
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex items-center gap-2.5 text-[13px] text-foreground-soft">
                  <Switch checked={switchOn} onCheckedChange={setSwitchOn} aria-label="示例开关" />
                  联网搜索：{switchOn ? '开启' : '关闭'}
                </div>
                <div className="flex items-center gap-2.5 text-[13px] text-muted">
                  <Switch disabled aria-label="禁用开关" />
                  禁用开关
                </div>
              </div>
              <div className="max-w-md">
                <SegmentedControl
                  ariaLabel="思考强度示例"
                  value={segment}
                  options={[
                    { value: 'low', label: '低' },
                    { value: 'high', label: '高' },
                    { value: 'max', label: '极深' }
                  ]}
                  onValueChange={setSegment}
                  fullWidth
                />
                <div className="mt-2 text-xs text-muted">当前选择：{segment}</div>
              </div>
            </div>
          </Panel>

          <Panel title="DropdownMenu、Dialog 与 AlertDialog" hint="Radix 原语经 components/ui 包装">
            <div className="flex flex-wrap items-center gap-2.5">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="sm">
                    <Cpu className="size-3.5" />
                    选择模型
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuLabel>模型</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={model} onValueChange={setModel}>
                    <DropdownMenuRadioItem value="flash" className="py-2">
                      DeepSeek V4.1 Flash
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="pro" className="py-2">
                      DeepSeek V4 Pro
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button variant="secondary" size="sm" onClick={() => setDialogOpen(true)}>
                打开对话框
              </Button>
              <Button variant="ghost-danger" size="sm" onClick={() => setAlertOpen(true)}>
                打开确认框
              </Button>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="工具提示示例">
                    <KeyRound className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>密钥只保存在主进程并使用系统加密</TooltipContent>
              </Tooltip>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>示例对话框</DialogTitle>
                  <DialogDescription>用于验证遮罩、圆角、标题与底部按钮在双主题下的观感。</DialogDescription>
                </DialogHeader>
                <div className="px-6 pt-1 text-[13px] leading-relaxed text-muted">
                  对话框内容区可以放说明文字、表单或设置项。
                </div>
                <DialogFooter className="pt-5">
                  <Button variant="secondary" size="sm" onClick={() => setDialogOpen(false)}>
                    取消
                  </Button>
                  <Button size="sm" onClick={() => setDialogOpen(false)}>
                    知道了
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <AlertDialog open={alertOpen} onOpenChange={setAlertOpen}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>删除这个对话？</AlertDialogTitle>
                  <AlertDialogDescription>删除后无法恢复，请确认是否继续。</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel asChild>
                    <Button variant="secondary" size="sm">
                      取消
                    </Button>
                  </AlertDialogCancel>
                  <AlertDialogAction asChild>
                    <Button variant="danger" size="sm" onClick={() => setAlertOpen(false)}>
                      删除
                    </Button>
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </Panel>

          <Panel title="Tabs、Spinner 与 ScrollArea" hint="导航与加载状态">
            <div className="grid gap-5 md:grid-cols-2">
              <Tabs value={tab} onValueChange={setTab}>
                <TabsList>
                  <TabsTrigger value="appearance">外观</TabsTrigger>
                  <TabsTrigger value="model">模型</TabsTrigger>
                  <TabsTrigger value="data">数据</TabsTrigger>
                </TabsList>
                <div className="mt-3 rounded-2xl border border-border bg-panel/35 p-4 text-[13px] text-muted">
                  <TabsContent value="appearance">外观设置内容</TabsContent>
                  <TabsContent value="model">模型设置内容</TabsContent>
                  <TabsContent value="data">数据管理内容</TabsContent>
                </div>
              </Tabs>
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3 text-muted">
                  <Spinner className="size-4 text-primary" />
                  <Spinner className="size-5 text-accent" />
                  <Spinner className="size-6 text-muted" />
                  <span className="text-xs">加载状态</span>
                </div>
                <ScrollArea className="h-24 rounded-2xl border border-border bg-panel/35 p-3">
                  <div className="space-y-1.5 text-xs text-muted">
                    {Array.from({ length: 8 }, (_, index) => (
                      <div key={index} className="rounded-lg bg-surface/70 px-2.5 py-1.5">
                        滚动区域条目 {index + 1}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
