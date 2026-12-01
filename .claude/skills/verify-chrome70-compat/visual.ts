import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import {
  artifactsDir,
  captureRoutes,
  CHROME70,
  cliOption,
  delay,
  ensureChrome70,
  installMotionOff,
  launchChrome,
  login,
  open,
  resolveTarget,
} from './harness.ts'

interface SurfaceFile {
  name: string
  route: string
  file: string
}

interface SurfaceCapture {
  surfaces: SurfaceFile[]
  userAgent: string
}

interface CompareResult {
  width?: number
  height?: number
  mismatchSize?: { modern: number[], chrome70: number[] }
  diffPixels?: number
  totalPixels?: number
  ratio?: number
  diffFile?: string
}

interface VisualBudget {
  threshold: number
  surfaces: Record<string, { ratio: number, note: string }>
}

interface Comparison extends CompareResult {
  name: string
  budget: number
  passed: boolean
}

const port = Number(cliOption('--port', '4173'))
const url = cliOption('--url', '')
const writeBudget = process.argv.includes('--write')
const account = process.env.WEILA_QA_ACCOUNT
const password = process.env.WEILA_QA_PASSWORD
const routes = [
  '#/home',
  '#/contact',
  '#/workbench',
  '#/message',
]
const budgetPath = path.resolve(import.meta.dirname, 'visual-budget.json')
const outDir = path.resolve(cliOption('--out', artifactsDir('visual')))

async function modernChromePath(): Promise<string> {
  const candidates = [
    process.env.CHROME_MODERN_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ]
  for (const candidate of candidates) {
    if (candidate && await stat(candidate).catch(() => null))
      return candidate
  }
  throw new Error('modern Chrome not found; set CHROME_MODERN_PATH to a Chrome or Chromium executable')
}

async function captureMessageSurfaces(chrome: Awaited<ReturnType<typeof launchChrome>>, prefix: string): Promise<SurfaceFile[]> {
  await chrome.evaluate(`location.hash = '#/workbench/message'`)
  if (!await chrome.waitFor('document.querySelectorAll(".session-list-item").length > 0', 30000))
    throw new Error(`${prefix}: message session list did not load`)
  await delay(1500)
  await chrome.evaluate('document.activeElement && document.activeElement.blur ? document.activeElement.blur() : null')
  await chrome.resetPointer()
  const listFile = path.join(outDir, `${prefix}-workbench-message.png`)
  await chrome.screenshot(listFile)
  const surfaces: SurfaceFile[] = [
    { name: 'workbench-message', route: '#/workbench/message', file: listFile },
  ]

  const rect = await chrome.rect('document.querySelector(".session-list-item")')
  if (rect) {
    await chrome.clickAt(rect)
    await delay(6000)
    await chrome.evaluate(`(function () {
      var row = document.querySelector('[data-msg-id]');
      var list = row ? row.parentElement : null;
      if (list) list.scrollTop = list.scrollHeight;
    })()`)
    await delay(800)
    await chrome.evaluate('document.activeElement && document.activeElement.blur ? document.activeElement.blur() : null')
    await chrome.resetPointer()
    const chatFile = path.join(outDir, `${prefix}-chat.png`)
    await chrome.screenshot(chatFile)
    surfaces.push({ name: 'chat', route: '#/workbench/message (first session)', file: chatFile })
  }
  return surfaces
}

async function captureAppSurfaces(chrome: Awaited<ReturnType<typeof launchChrome>>, prefix: string): Promise<SurfaceFile[]> {
  await chrome.evaluate(`location.hash = '#/workbench/application'`)
  if (!await chrome.waitFor('Array.prototype.some.call(document.querySelectorAll("button"), function (button) { return (button.innerText || "").trim() === "创建应用" })', 20000))
    throw new Error(`${prefix}: application page did not load`)
  await delay(1500)
  await chrome.evaluate('document.activeElement && document.activeElement.blur ? document.activeElement.blur() : null')
  await chrome.resetPointer()
  const appFile = path.join(outDir, `${prefix}-application.png`)
  await chrome.screenshot(appFile)
  const surfaces: SurfaceFile[] = [
    { name: 'application', route: '#/workbench/application', file: appFile },
  ]

  await chrome.clickByText('button', '创建应用')
  await delay(1200)
  await chrome.evaluate('document.activeElement && document.activeElement.blur ? document.activeElement.blur() : null')
  await chrome.resetPointer()
  const modalFile = path.join(outDir, `${prefix}-application-modal.png`)
  await chrome.screenshot(modalFile)
  surfaces.push({ name: 'application-modal', route: '#/workbench/application (create)', file: modalFile })
  await chrome.evaluate(`(function () { var close = document.querySelector('.ui-modal-close'); if (close) close.click() })()`)
  await delay(800)

  await chrome.evaluate(`location.hash = '#/contact/member'`)
  await delay(6000)
  const editReady = await chrome.evaluate<boolean>('Array.prototype.some.call(document.querySelectorAll("button"), function (button) { return (button.innerText || "").trim() === "编辑" })')
  if (editReady) {
    await chrome.clickByText('button', '编辑')
    await delay(1500)
    await chrome.evaluate('document.activeElement && document.activeElement.blur ? document.activeElement.blur() : null')
    await chrome.resetPointer()
    const memberFile = path.join(outDir, `${prefix}-member-modal.png`)
    await chrome.screenshot(memberFile)
    surfaces.push({ name: 'member-modal', route: '#/contact/member (edit)', file: memberFile })
    await chrome.evaluate(`(function () { var close = document.querySelector('.ui-modal-close'); if (close) close.click() })()`)
    await delay(600)
  }
  return surfaces
}

async function captureSurface(executablePath: string, prefix: string, target: string): Promise<SurfaceCapture> {
  const chrome = await launchChrome(executablePath)
  try {
    await installMotionOff(chrome)
    if (!await open(chrome, target))
      throw new Error(`${prefix}: app did not mount`)
    const surfaces: SurfaceFile[] = []
    const loginFile = path.join(outDir, `${prefix}-login.png`)
    await chrome.resetPointer()
    await chrome.screenshot(loginFile)
    surfaces.push({ name: 'login', route: '#/login', file: loginFile })
    const result = await login(chrome, account!, password!)
    if (result.status !== 'ok')
      throw new Error(`${prefix}: login failed (${result.hash})`)
    surfaces.push(...await captureRoutes(chrome, outDir, prefix, routes))
    surfaces.push(...await captureMessageSurfaces(chrome, prefix))
    surfaces.push(...await captureAppSurfaces(chrome, prefix))
    return { surfaces, userAgent: await chrome.evaluate<string>('navigator.userAgent') }
  }
  finally {
    await chrome.close().catch(() => {})
  }
}

async function compare(modernFile: string, chrome70File: string, diffFile: string, threshold: number): Promise<CompareResult> {
  const modern = PNG.sync.read(await readFile(modernFile))
  const candidate = PNG.sync.read(await readFile(chrome70File))
  if (modern.width !== candidate.width || modern.height !== candidate.height) {
    return {
      mismatchSize: {
        modern: [modern.width, modern.height],
        chrome70: [candidate.width, candidate.height],
      },
    }
  }
  const diff = new PNG({ width: modern.width, height: modern.height })
  const diffPixels = pixelmatch(modern.data, candidate.data, diff.data, modern.width, modern.height, { threshold, includeAA: false })
  await writeFile(diffFile, PNG.sync.write(diff))
  return {
    width: modern.width,
    height: modern.height,
    diffPixels,
    totalPixels: modern.width * modern.height,
    ratio: diffPixels / (modern.width * modern.height),
    diffFile,
  }
}

async function loadBudget(): Promise<VisualBudget> {
  try {
    return JSON.parse(await readFile(budgetPath, 'utf8')) as VisualBudget
  }
  catch {
    return { threshold: 0.1, surfaces: {} }
  }
}

async function main(): Promise<void> {
  if (!account || !password)
    throw new Error('WEILA_QA_ACCOUNT and WEILA_QA_PASSWORD are required for the visual gate')
  await mkdir(outDir, { recursive: true })
  const { target, server } = await resolveTarget({ url, port })
  const budget = await loadBudget()
  const threshold = budget.threshold ?? 0.1
  const failures: string[] = []
  const comparisons: Comparison[] = []

  try {
    const modern = await captureSurface(await modernChromePath(), 'modern', target)
    const candidate = await captureSurface(await ensureChrome70(), 'chrome70', target)
    const candidateByName = new Map(candidate.surfaces.map(surface => [surface.name, surface]))

    for (const surface of modern.surfaces) {
      const other = candidateByName.get(surface.name)
      if (!other) {
        failures.push(`${surface.name}: missing from Chrome 70 capture`)
        continue
      }
      const result = await compare(surface.file, other.file, path.join(outDir, `diff-${surface.name}.png`), threshold)
      const allowed = budget.surfaces[surface.name]
      const measuredBudget = Math.max(Number(((result.ratio ?? 1) * 1.2).toFixed(4)), 0.0005)
      const budgetRatio = writeBudget
        ? measuredBudget
        : (allowed?.ratio ?? measuredBudget)
      if (writeBudget) {
        budget.surfaces[surface.name] = {
          ratio: measuredBudget,
          note: allowed?.note ?? 'Ratchet: lower after each fix; raise only with a reviewed reason.',
        }
      }
      const passed = !result.mismatchSize && (result.ratio ?? 1) <= budgetRatio
      comparisons.push({
        name: surface.name,
        ...result,
        budget: budgetRatio,
        passed,
      })
      if (!passed) {
        failures.push(result.mismatchSize
          ? `${surface.name}: screenshot size mismatch ${JSON.stringify(result.mismatchSize)}`
          : `${surface.name}: diff ${((result.ratio ?? 0) * 100).toFixed(3)}% > budget ${(budgetRatio * 100).toFixed(3)}%`)
      }
    }

    if (writeBudget)
      await writeFile(budgetPath, `${JSON.stringify(budget, null, 2)}\n`)

    const report = {
      reference: `modern Chrome (${modern.userAgent})`,
      candidate: `Chromium ${CHROME70.version} (${candidate.userAgent})`,
      target,
      threshold,
      comparisons,
      failures,
      screenshots: outDir,
    }
    await writeFile(path.join(outDir, 'visual-report.json'), `${JSON.stringify(report, null, 2)}\n`)

    console.log(`Chrome 70 visual parity (${report.candidate})`)
    console.log(`  reference: ${report.reference}`)
    for (const comparison of comparisons) {
      const detail = comparison.mismatchSize
        ? 'size mismatch'
        : `${((comparison.ratio ?? 0) * 100).toFixed(3)}% / ${(comparison.budget * 100).toFixed(3)}%`
      console.log(`  ${comparison.name.padEnd(10)} ${detail.padEnd(24)} ${comparison.passed ? 'ok' : 'FAIL'}`)
    }
    console.log(`  report: ${path.join(outDir, 'visual-report.json')}`)

    if (failures.length > 0) {
      console.error(`\nFAIL: ${failures.length} issue(s)`)
      for (const failure of failures)
        console.error(`  ${failure}`)
      if (server)
        console.error(`\npreview log:\n${server.log().split('\n').slice(-15).join('\n')}`)
      process.exitCode = 1
    }
    else {
      console.log('\nPASS')
    }
  }
  finally {
    server?.child.kill('SIGKILL')
  }
}

main().catch((error) => {
  console.error('visual check crashed', error)
  process.exit(1)
})
