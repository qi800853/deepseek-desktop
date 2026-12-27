import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { _electron as electron } from '@playwright/test'
import { startMockServer } from '../mock/deepseek-server.mjs'

const root = resolve(import.meta.dirname, '../..')
const wantScreenshots = process.argv.includes('--screenshots')
const keepArtifacts = process.argv.includes('--keep')
const shotsDir = resolve(root, 'docs/screenshots')
const VALID_KEY = 'sk-demo-valid-1234567890'
const INVALID_KEY = 'sk-demo-invalid-key'

const startedAt = Date.now()
const logStep = (name) => console.log(`\n[${((Date.now() - startedAt) / 1000).toFixed(1)}s] ${name}`)

async function screenshot(page, name, { delay = 350, animations = 'disabled' } = {}) {
  if (!wantScreenshots) return
  mkdirSync(shotsDir, { recursive: true })
  await page.waitForTimeout(delay)
  const target = join(shotsDir, name)
  await page.screenshot({ path: target, animations })
  console.log(`  screenshot -> ${relative(root, target)}`)
}

async function setLogScroll(page, position, offset = 0) {
  await page.evaluate(
    ({ value, delta }) => {
      const element = document.querySelector('[role="log"]')
      if (!element) return
      if (value === 'bottom') element.scrollTop = element.scrollHeight
      else if (value === 'top') element.scrollTop = 0
      else element.scrollTop = value
      element.scrollTop += delta
    },
    { value: position, delta: offset }
  )
  await page.waitForTimeout(200)
}

async function dismissToasts(page) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const button = page.locator('button[aria-label="关闭提示"]').first()
    if ((await button.count()) === 0) break
    await button.click({ timeout: 1000 }).catch(() => {})
    await page.waitForTimeout(80)
  }
}

async function waitUntil(predicate, timeout = 5000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    if (await predicate()) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('waitUntil timed out')
}

async function waitForReply(page) {
  const stop = page.getByRole('button', { name: '停止生成' })
  await stop.waitFor({ state: 'visible', timeout: 6000 }).catch(() => {})
  await stop.waitFor({ state: 'hidden', timeout: 30000 })
  await page.waitForTimeout(200)
}

async function launchApp(mockBaseUrl, userDataDir, { colorScheme = 'dark' } = {}) {
  const env = {
    ...process.env,
    DEEPSEEK_BASE_URL: mockBaseUrl,
    DEEPSEEK_USER_DATA: userDataDir,
    DEEPSEEK_E2E_SAVE_DIR: join(userDataDir, 'exports')
  }
  delete env.ELECTRON_RUN_AS_NODE
  const packagedExe = process.env.DEEPSEEK_E2E_EXECUTABLE
  const app = packagedExe
    ? await electron.launch({ executablePath: resolve(root, packagedExe), env, timeout: 60000 })
    : await electron.launch({ args: ['.'], cwd: root, env, timeout: 60000 })
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await page.emulateMedia({ colorScheme })

  await app.evaluate(({ BrowserWindow, screen }) => {
    const win = BrowserWindow.getAllWindows()[0]
    const area = screen.getPrimaryDisplay().workAreaSize
    const width = Math.min(1440, area.width - 20)
    const height = Math.max(760, Math.min(1000, Math.max(area.height - 20, 1000)))
    win.setSize(width, height)
    win.setPosition(Math.round((area.width - width) / 2), 0)
    win.focus()
  })
  await page.waitForTimeout(450)
  const viewport = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio }))
  console.log(`  window viewport: ${viewport.width}x${viewport.height} @${viewport.dpr}x`)
  return { app, page }
}

const mock = await startMockServer({ quiet: false })
const userDataDir = mkdtempSync(join(tmpdir(), 'deepseek-desktop-e2e-'))
let app = null
let page = null

try {
  logStep('启动 Electron（首次运行，走三步向导）')
  ;({ app, page } = await launchApp(mock.baseUrl, userDataDir, { colorScheme: 'dark' }))

  await page.getByRole('heading', { name: '欢迎使用 DeepSeek Desktop' }).waitFor({ timeout: 15000 })
  await page.getByText('把 DeepSeek').waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), true, '首次启动应跟随系统深色')
  await screenshot(page, '02-onboarding.png', { delay: 700 })

  logStep('向导第 2 步：无效 Key 被拒绝，有效 Key 校验并保存')
  await page.getByRole('button', { name: '开始配置' }).click()
  await page.getByRole('heading', { name: '连接 DeepSeek' }).waitFor()
  const keyInput = page.getByLabel('DeepSeek API Key')
  await keyInput.fill(INVALID_KEY)
  await page.getByRole('button', { name: '验证并继续' }).click()
  await page.getByText('API Key 无效或已失效，请到设置中更换。').waitFor({ timeout: 10000 })
  assert.ok(mock.counts.models >= 1, '应调用 GET /models 校验 Key')

  await keyInput.fill(VALID_KEY)
  await page.getByRole('button', { name: '验证并继续' }).click()
  await page.getByRole('heading', { name: '按你的习惯开始' }).waitFor({ timeout: 10000 })
  assert.ok(mock.counts.models >= 2, '有效 Key 应再次校验')
  await page.getByRole('button', { name: /深海暗色/ }).click()
  await page.waitForTimeout(300)
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), true)
  await screenshot(page, '03-onboarding-preferences.png', { delay: 500 })

  logStep('进入主界面，发送联网搜索问题并验证流式过程')
  await page.getByRole('button', { name: /进入 DeepSeek Desktop/ }).click()
  await page.getByRole('heading', { name: '今天有什么可以帮到你？' }).waitFor({ timeout: 10000 })
  await page.getByText('API Key 已配置').waitFor()
  assert.ok((await page.locator('aside').getByText(VALID_KEY).count()) === 0, '侧栏不应出现明文 API Key')

  await page.getByRole('button', { name: /联网查最新动态/ }).click()
  await page.getByRole('button', { name: '停止生成' }).waitFor({ state: 'visible', timeout: 6000 })
  await waitForReply(page)

  const log = page.getByRole('log', { name: '对话消息' })
  await log.getByRole('button', { name: '复制回答' }).last().waitFor({ timeout: 10000 })
  assert.equal((await page.locator('header h1').textContent())?.trim(), 'DeepSeek V4.1 更新要点', '会话标题应由 API 返回')
  await log.getByText('联网搜索', { exact: true }).waitFor()
  await log.getByText('DeepSeek-V4.1-Flash-1214 更新', { exact: true }).waitFor()
  await log.getByText('deepseek-ai/chat-demo：官方开源演示客户端', { exact: true }).waitFor()
  await log.getByText('已深度思考', { exact: false }).first().waitFor()
  assert.ok((await log.locator('a.citation-badge').count()) >= 2, '回答应带引用角标')
  assert.ok((await log.locator('table, pre, ul li').count()) >= 1, '回答应渲染 Markdown 列表')

  const searchRequest = mock.recorded.find((item) => item.scenario === 'search')
  assert.ok(searchRequest, 'mock 应收到联网搜索请求')
  assert.equal(searchRequest.model, 'deepseek-flash')
  assert.equal(searchRequest.effort, 'high')
  assert.ok(searchRequest.tools.includes('deepseek_web_search') && searchRequest.tools.includes('deepseek_read_url'))
  assert.equal(searchRequest.title, true, '首轮请求应开启标题')
  assert.equal(searchRequest.messageCount, 2, '首轮请求应包含 latest_reminder + user 两条消息')
  assert.match(searchRequest.reminder ?? '', /^\d{4}-\d{2}-\d{2},星期[一二三四五六日],.*,App,中文$/, 'latest_reminder 必须符合 API 格式且 platform 为 App')

  await dismissToasts(page)
  await setLogScroll(page, 'top')
  await screenshot(page, '01-hero-dark.png', { delay: 500 })

  logStep('展开思考过程并截图')
  const thinkingToggle = log.locator('button', { hasText: '已深度思考' }).last()
  await thinkingToggle.click()
  await log.getByText(/资料一致：模型升级到 V4\.1-Flash-1214/).waitFor()
  await setLogScroll(page, 'top')
  await screenshot(page, '04-thinking.png', { delay: 400 })
  await thinkingToggle.click()
  await setLogScroll(page, 'top')

  logStep('模型与思考深度菜单')
  await page.locator('button[aria-label^="思考深度"]').click()
  await page.getByRole('menu').waitFor()
  await page.getByRole('menuitemradio', { name: /思考 · 极深/ }).waitFor()
  await screenshot(page, '05-thinking-levels.png', { delay: 350 })
  await page.keyboard.press('Escape')
  await page.getByRole('menu').waitFor({ state: 'hidden' })

  await page.locator('button[aria-label^="当前模型"]').click()
  await page.getByRole('menu').waitFor()
  await page.getByRole('menuitemradio', { name: /DeepSeek V4 Pro/ }).waitFor()
  await screenshot(page, '06-models.png', { delay: 350 })
  await page.keyboard.press('Escape')
  await page.getByRole('menu').waitFor({ state: 'hidden' })

  logStep('设置对话框与密钥标签页')
  await dismissToasts(page)
  await page.locator('button[title="打开设置"]').click()
  const settingsDialog = page.getByRole('dialog', { name: '设置' })
  await settingsDialog.waitFor()
  await settingsDialog.getByRole('heading', { name: '外观主题' }).waitFor()
  await screenshot(page, '07-settings.png', { delay: 400 })
  await settingsDialog.getByRole('tab', { name: 'API Key' }).click()
  await settingsDialog.getByText('sk-de••••••••7890').waitFor()
  assert.ok((await settingsDialog.getByText(VALID_KEY).count()) === 0, '设置页不应出现明文 API Key')
  await settingsDialog.getByRole('button', { name: '关闭设置' }).click()
  await settingsDialog.waitFor({ state: 'hidden' })

  logStep('切换浅色主题，新建代码对话并验证高亮与表格')
  await page.locator('aside button[aria-label="切换主题"]').click()
  await page.waitForFunction(() => !document.documentElement.classList.contains('dark'))
  await page.getByRole('button', { name: '开启新对话' }).click()
  await page.getByRole('heading', { name: '今天有什么可以帮到你？' }).waitFor()
  await page.getByRole('button', { name: /帮我写一段代码/ }).click()
  await waitForReply(page)
  await log.getByText('export interface RetryOptions').waitFor({ timeout: 10000 })
  await log.locator('pre code').first().waitFor()
  await log.locator('table').first().waitFor()
  assert.equal((await page.locator('header h1').textContent())?.trim(), 'TypeScript 重试 fetch 封装')
  await dismissToasts(page)
  await setLogScroll(page, 'top')
  await screenshot(page, '08-light-code.png', { delay: 500 })
  await setLogScroll(page, 'bottom')

  logStep('切换 Pro + 极深思考，发送追问并校验请求体')
  await page.locator('button[aria-label^="思考深度"]').click()
  await page.getByRole('menuitemradio', { name: /思考 · 极深/ }).click()
  await page.locator('button[aria-label^="思考深度"]').filter({ hasText: '极深' }).waitFor()
  await page.locator('button[aria-label^="当前模型"]').click()
  await page.getByRole('menuitemradio', { name: /DeepSeek V4 Pro/ }).click()
  await page.locator('button[aria-label^="当前模型"]').filter({ hasText: 'Pro' }).waitFor()
  const beforeFollowUp = mock.recorded.length
  const input = page.getByLabel('输入消息')
  await input.fill('再解释一下为什么要加抖动？')
  await input.press('Enter')
  await waitForReply(page)
  const followUp = mock.recorded[beforeFollowUp]
  assert.ok(followUp, '追问应发出新请求')
  assert.equal(followUp.model, 'deepseek-v4-pro')
  assert.equal(followUp.effort, 'max')
  assert.equal(followUp.scenario, 'generic')
  assert.equal(followUp.title, false, '非首轮请求不应再开启标题')
  assert.ok(followUp.messageCount >= 4, '追问应携带历史上下文')

  logStep('切回深海暗色，新建数学对话并验证公式渲染')
  await page.locator('aside button[aria-label="切换主题"]').click()
  await page.waitForFunction(() => document.documentElement.classList.contains('dark'))
  await page.getByRole('button', { name: '开启新对话' }).click()
  await page.getByRole('heading', { name: '今天有什么可以帮到你？' }).waitFor()
  assert.ok((await page.locator('aside').getByText('DeepSeek V4.1 更新要点').count()) >= 1, '历史对话应出现在侧栏')
  await page.getByRole('button', { name: /拆解一道难题/ }).click()
  await waitForReply(page)
  await log.getByText('答案：', { exact: false }).waitFor({ timeout: 10000 })
  assert.ok((await log.locator('.katex').count()) >= 1, '应使用 KaTeX 渲染数学公式')
  await dismissToasts(page)
  await setLogScroll(page, 'bottom')
  await screenshot(page, '09-math-dark.png', { delay: 500 })

  logStep('朗读回答（TTS）')
  const readButton = log.getByRole('button', { name: '朗读回答' }).last()
  await readButton.click()
  await waitUntil(() => mock.counts.tts >= 1, 6000)
  const stopRead = log.getByRole('button', { name: '停止朗读' }).last()
  if ((await stopRead.count()) > 0) {
    await stopRead.click().catch(() => {})
  }
  await dismissToasts(page)

  logStep('上传文档并随消息发送')
  await page.getByRole('button', { name: '开启新对话' }).click()
  await page.getByRole('heading', { name: '今天有什么可以帮到你？' }).waitFor()
  const notePath = join(userDataDir, '项目笔记.md')
  writeFileSync(notePath, '# 项目笔记\n\n- 记录一：验证文件上传\n- 记录二：验证 file_id 引用\n', 'utf8')
  await page.locator('input[type="file"]').first().setInputFiles(notePath)
  await page.getByText('项目笔记.md').waitFor({ timeout: 10000 })
  await page.getByText('上传解析中…').waitFor({ state: 'hidden', timeout: 10000 })
  const beforeFileRequest = mock.recorded.length
  const fileDraft = page.getByLabel('输入消息')
  await fileDraft.fill('总结这份笔记的要点。')
  await fileDraft.press('Enter')
  await waitForReply(page)
  await log.getByRole('button', { name: '复制回答' }).last().waitFor({ timeout: 10000 })
  const fileRequest = mock.recorded[beforeFileRequest]
  assert.ok(fileRequest?.hasFile, '消息请求应包含上传文件对应的 file_id 块')
  assert.equal(mock.counts.files, 1, '应先调用 Files API 上传附件')
  await log.getByText('项目笔记.md').waitFor()
  await dismissToasts(page)
  await setLogScroll(page, 'top')
  await screenshot(page, '10-file-chat.png', { delay: 400 })

  logStep('编辑重发与重新生成')
  await log.getByRole('button', { name: '编辑并重新发送' }).last().click({ force: true })
  await page.getByText('正在编辑消息，发送后会替换原提问及之后的回答').waitFor()
  const editInput = page.getByLabel('输入消息')
  assert.equal(await editInput.inputValue(), '总结这份笔记的要点。')
  await editInput.fill('用一句话总结这份笔记。')
  const beforeEdit = mock.recorded.length
  await editInput.press('Enter')
  await waitForReply(page)
  const editRequest = mock.recorded[beforeEdit]
  assert.ok(editRequest, '编辑重发应发出新请求')
  assert.equal(editRequest.messageCount, 2, '编辑重发应替换原提问而不是追加历史')
  assert.equal(editRequest.hasFile, false, '编辑重发不携带旧附件')
  assert.equal(await log.getByText('总结这份笔记的要点。').count(), 0, '旧提问应被替换')
  const beforeRegenerate = mock.recorded.length
  await log.getByRole('button', { name: '重新生成' }).last().click()
  await waitForReply(page)
  assert.equal(mock.recorded.length, beforeRegenerate + 1, '重新生成应再次发起请求')
  await log.getByRole('button', { name: '复制回答' }).last().waitFor({ timeout: 10000 })
  await dismissToasts(page)

  logStep('导出备份、校验不含密钥并重新导入')
  await page.locator('button[title="打开设置"]').click()
  const dataSettings = page.getByRole('dialog', { name: '设置' })
  await dataSettings.waitFor()
  await dataSettings.getByRole('tab', { name: '数据管理' }).click()
  await dataSettings.getByRole('button', { name: '导出备份' }).click()
  const exportsDir = join(userDataDir, 'exports')
  await waitUntil(() => existsSync(exportsDir) && readdirSync(exportsDir).some((name) => name.endsWith('.json')), 8000)
  const backupName = readdirSync(exportsDir).find((name) => name.endsWith('.json'))
  const backupPath = join(exportsDir, backupName)
  const rawBackup = readFileSync(backupPath, 'utf8')
  const backup = JSON.parse(rawBackup)
  assert.ok(backup.conversations.length >= 4, '备份应包含全部非空会话')
  assert.ok(!rawBackup.includes(VALID_KEY), '备份不得包含明文 API Key')
  await page.getByText('已导出全部对话').waitFor({ timeout: 5000 })
  await dataSettings.locator('input[type="file"]').setInputFiles(backupPath)
  const importDialog = page.getByRole('alertdialog')
  await importDialog.waitFor()
  await importDialog.getByRole('button', { name: '覆盖并导入' }).click()
  await page.getByText('备份已导入').waitFor({ timeout: 10000 })
  await importDialog.waitFor({ state: 'hidden' })
  await dataSettings.getByRole('button', { name: '关闭设置' }).click()
  await dataSettings.waitFor({ state: 'hidden' })
  await dismissToasts(page)
  await page.locator('aside button[title="DeepSeek V4.1 更新要点"]').waitFor()

  logStep('侧栏重命名对话')
  const manageSearch = page.locator('aside button[aria-label="管理对话：DeepSeek V4.1 更新要点"]')
  await manageSearch.waitFor({ state: 'attached' })
  await manageSearch.click({ force: true })
  await page.getByRole('menuitem', { name: '重命名' }).click()
  const renameDialog = page.getByRole('dialog', { name: '重命名对话' })
  await renameDialog.waitFor()
  await renameDialog.getByLabel('对话标题').fill('DeepSeek V4.1 更新速览')
  await renameDialog.getByRole('button', { name: '保存名称' }).click()
  await renameDialog.waitFor({ state: 'hidden' })
  await page.locator('aside button[title="DeepSeek V4.1 更新速览"]').waitFor()

  logStep('Mermaid 图表按需渲染')
  await page.getByRole('button', { name: '开启新对话' }).click()
  await page.getByRole('heading', { name: '今天有什么可以帮到你？' }).waitFor()
  const diagramInput = page.getByLabel('输入消息')
  await diagramInput.fill('画一个请求重试流程的 Mermaid 流程图。')
  await diagramInput.press('Enter')
  await waitForReply(page)
  await log.locator('.mermaid-body svg').waitFor({ timeout: 20000 })
  await log.locator('.mermaid-body').getByText('发起请求').waitFor({ timeout: 5000 })
  assert.equal((await page.locator('header h1').textContent())?.trim(), '请求重试流程图')
  await dismissToasts(page)
  await setLogScroll(page, 'top')
  await screenshot(page, '11-mermaid-dark.png', { delay: 900, animations: 'allow' })

  logStep('关闭并重新打开应用，验证设置与会话持久化')
  await app.close()
  app = null
  ;({ app, page } = await launchApp(mock.baseUrl, userDataDir, { colorScheme: 'light' }))
  await page.waitForSelector('header h1', { timeout: 15000 })
  assert.equal((await page.getByRole('heading', { name: '欢迎使用 DeepSeek Desktop' }).count()), 0, '重启后不应再次进入向导')
  await page.locator('aside button[title="DeepSeek V4.1 更新速览"]').waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), true, '重启后应保持深海暗色')
  await page.getByRole('log', { name: '对话消息' }).waitFor()
  assert.ok(mock.counts.messages >= 8, '应至少完成 8 次流式请求（含 Mermaid 场景）')
  assert.ok((await page.locator('aside').getByText('API Key 已配置').count()) === 1)

  console.log('\nE2E 冒烟测试通过')
  console.log(`  mock 统计：models=${mock.counts.models} messages=${mock.counts.messages} files=${mock.counts.files} tts=${mock.counts.tts} asr=${mock.counts.asr}`)
  console.log(`  请求场景：${mock.recorded.map((item) => `${item.scenario}:${item.model}/${item.effort ?? 'off'}`).join(', ')}`)
} catch (error) {
  console.error('\nE2E 冒烟测试失败：', error)
  if (page && !page.isClosed()) {
    try {
      const debugDir = resolve(root, 'tmp/eo/e2e')
      mkdirSync(debugDir, { recursive: true })
      await page.screenshot({ path: join(debugDir, 'failure.png') })
      console.error(`  失败截图已保存：${relative(root, join(debugDir, 'failure.png'))}`)
    } catch {
      // 失败截图失败不覆盖原始错误
    }
  }
  process.exitCode = 1
} finally {
  if (app) {
    await app.close().catch(() => {})
  }
  await mock.close()
  if (!keepArtifacts) {
    rmSync(userDataDir, { recursive: true, force: true })
  } else {
    console.log(`  保留用户数据目录：${userDataDir}`)
  }
}
