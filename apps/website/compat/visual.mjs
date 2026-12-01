import { spawn } from 'node:child_process'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import { CHROME70, ensureChrome70 } from './browser.mjs'
import { launchBrowser, waitForPort } from './cdp.mjs'
import { captureRoutes, installMotionOff, login, open } from './session.mjs'

const here = import.meta.dirname
const appDir = path.resolve(here, '..')
const args = process.argv.slice(2)
function option(name, fallback) {
  const index = args.indexOf(name)
  return index >= 0 && args[index + 1]
    ? args[index + 1]
    : fallback
}

const port = Number(option('--port', '4173'))
const url = option('--url', '')
const writeBudget = args.includes('--write')
const account = process.env.WEILA_QA_ACCOUNT
const password = process.env.WEILA_QA_PASSWORD
const routes = [
  '#/home',
  '#/contact',
  '#/workbench',
  '#/message',
]
const budgetPath = path.resolve(here, 'visual-budget.json')
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const outDir = path.resolve(option('--out', path.join(here, 'artifacts', `visual-${stamp}`)))

async function startPreview() {
  const index = await stat(path.join(appDir, 'dist', 'index.html')).catch(() => null)
  if (!index)
    throw new Error('dist/index.html is missing; run pnpm build:web first')
  const child = spawn('pnpm', [
    'exec',
    'vite',
    'preview',
    '--port',
    String(port),
    '--strictPort',
    '--host',
    '127.0.0.1',
  ], {
    cwd: appDir,
    env: { ...process.env, WEILA_API_ORIGIN: process.env.WEILA_API_ORIGIN || 'https://api.voischat.cn' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  child.stdout.on('data', (chunk) => {
    log += chunk
  })
  child.stderr.on('data', (chunk) => {
    log += chunk
  })
  await waitForPort(port)
  return {
    child,
    log: () => log,
  }
}

async function modernChromePath() {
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

async function captureSurface(executablePath, prefix, target, needsLogin) {
  const chrome = await launchBrowser(executablePath)
  try {
    await installMotionOff(chrome)
    const mounted = await open(chrome, target)
    if (!mounted)
      throw new Error(`${prefix}: app did not mount`)
    const surfaces = []
    const loginFile = path.join(outDir, `${prefix}-login.png`)
    await chrome.screenshot(loginFile)
    surfaces.push({ name: 'login', route: '#/login', file: loginFile })
    if (needsLogin) {
      const result = await login(chrome, account, password)
      if (result.status !== 'ok')
        throw new Error(`${prefix}: login failed (${result.hash})`)
      surfaces.push(...await captureRoutes(chrome, outDir, prefix, routes))
    }
    return { surfaces, userAgent: await chrome.evaluate('navigator.userAgent') }
  }
  finally {
    await chrome.close().catch(() => {})
  }
}

async function compare(modernFile, chrome70File, diffFile, threshold) {
  const modern = PNG.sync.read(await readFile(modernFile))
  const candidate = PNG.sync.read(await readFile(chrome70File))
  if (modern.width !== candidate.width || modern.height !== candidate.height) {
    return {
      width: modern.width,
      height: modern.height,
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

async function loadBudget() {
  try {
    return JSON.parse(await readFile(budgetPath, 'utf8'))
  }
  catch {
    return { threshold: 0.1, surfaces: {} }
  }
}

async function main() {
  if (!account || !password)
    throw new Error('WEILA_QA_ACCOUNT and WEILA_QA_PASSWORD are required for the visual gate')
  await mkdir(outDir, { recursive: true })
  const server = url
    ? null
    : await startPreview()
  const target = url || `https://127.0.0.1:${port}/`
  const budget = await loadBudget()
  const threshold = budget.threshold ?? 0.1
  const failures = []

  try {
    const modern = await captureSurface(await modernChromePath(), 'modern', target, true)
    const candidate = await captureSurface(await ensureChrome70(), 'chrome70', target, true)
    const candidateByName = new Map(candidate.surfaces.map(surface => [surface.name, surface]))
    const comparisons = []

    for (const surface of modern.surfaces) {
      const other = candidateByName.get(surface.name)
      if (!other) {
        failures.push(`${surface.name}: missing from Chrome 70 capture`)
        continue
      }
      const diffFile = path.join(outDir, `diff-${surface.name}.png`)
      const result = await compare(surface.file, other.file, diffFile, threshold)
      const allowed = budget.surfaces?.[surface.name]
      const measuredBudget = Math.max(Number((result.ratio ?? 1) * 1.2).toFixed(4), 0.0005)
      const budgetRatio = writeBudget
        ? measuredBudget
        : (allowed?.ratio ?? measuredBudget)
      if (writeBudget) {
        budget.surfaces = budget.surfaces ?? {}
        budget.surfaces[surface.name] = {
          ratio: measuredBudget,
          note: allowed?.note ?? 'Ratchet: lower after each fix; raise only with a reviewed reason.',
        }
      }
      const passed = !result.mismatchSize && result.ratio <= budgetRatio
      comparisons.push({
        name: surface.name,
        ...result,
        budget: budgetRatio,
        passed,
      })
      if (!passed) {
        failures.push(result.mismatchSize
          ? `${surface.name}: screenshot size mismatch ${JSON.stringify(result.mismatchSize)}`
          : `${surface.name}: diff ${(result.ratio * 100).toFixed(3)}% > budget ${(budgetRatio * 100).toFixed(3)}%`)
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
        : `${(comparison.ratio * 100).toFixed(3)}% / ${(comparison.budget * 100).toFixed(3)}%`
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
    if (server)
      server.child.kill('SIGKILL')
  }
}

main().catch((error) => {
  console.error('visual check crashed', error)
  process.exit(1)
})
