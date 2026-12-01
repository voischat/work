import { spawn } from 'node:child_process'
import { mkdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { CHROME70, ensureChrome70 } from './browser.mjs'
import { launchBrowser, waitForPort } from './cdp.mjs'
import { login as loginWithQa } from './session.mjs'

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
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const outDir = path.resolve(option('--out', path.join(here, 'artifacts', stamp)))
const account = process.env.WEILA_QA_ACCOUNT
const password = process.env.WEILA_QA_PASSWORD
const isApiConsoleError = text => /errcode=/.test(text) || /request=https?:\/\//.test(text) || /\/v[12]\//.test(text)
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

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

async function bootState(chrome) {
  return chrome.evaluate(`(function () {
    var app = document.getElementById('app');
    return {
      href: location.href,
      title: document.title,
      appChildren: app ? app.children.length : -1,
      text: app ? (app.innerText || '').slice(0, 160) : '',
      innerWidth: innerWidth,
      innerHeight: innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      features: {
        globalThis: typeof globalThis,
        fromEntries: typeof Object.fromEntries,
        hasOwn: typeof Object.hasOwn,
        allSettled: typeof Promise.allSettled,
        replaceAll: typeof String.prototype.replaceAll,
        queueMicrotask: typeof queueMicrotask,
        weakRef: typeof WeakRef,
        getAnimations: typeof Element.prototype.getAnimations,
        aggregateError: typeof AggregateError
      }
    };
  })()`)
}

async function routeState(chrome) {
  return chrome.evaluate(`(function () {
    var app = document.getElementById('app');
    var tabbar = document.querySelector('.mobile-tabbar');
    var rect = tabbar ? tabbar.getBoundingClientRect() : null;
    return {
      hash: location.hash,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      text: app ? (app.innerText || '').slice(0, 120) : '',
      tabbar: rect ? { visible: rect.width > 0 && rect.height > 0, height: rect.height } : null
    };
  })()`)
}

async function main() {
  await mkdir(outDir, { recursive: true })
  const server = url
    ? null
    : await startPreview()
  const target = url || `https://127.0.0.1:${port}/`
  const executablePath = await ensureChrome70()
  const chrome = await launchBrowser(executablePath)
  const failures = []

  try {
    await chrome.navigate(target)
    const mounted = await chrome.waitFor('document.getElementById("app") && document.getElementById("app").children.length > 0', 20000)
    await delay(3000)

    const boot = await bootState(chrome)
    await chrome.screenshot(path.join(outDir, 'boot.png'))
    if (!mounted)
      failures.push('app did not mount within 20s')
    if (boot.appChildren < 1)
      failures.push(`#app has ${boot.appChildren} children`)
    for (const [feature, kind] of Object.entries(boot.features)) {
      if (kind === 'undefined')
        failures.push(`polyfill missing at runtime: ${feature}`)
    }
    if (chrome.pageErrors.length > 0)
      failures.push(`uncaught page errors: ${chrome.pageErrors.length}`)

    let login = {
      status: 'skipped',
      reason: account && password
        ? 'app did not mount'
        : 'WEILA_QA_ACCOUNT and WEILA_QA_PASSWORD are not set',
    }
    if (account && password && mounted) {
      login = await loginWithQa(chrome, account, password)
      await chrome.screenshot(path.join(outDir, 'login.png'))
      if (login.status !== 'ok')
        failures.push('login did not reach #/home')
    }

    const routes = []
    if (login.status === 'ok') {
      for (const route of [
        '#/home',
        '#/contact',
        '#/workbench',
        '#/message',
      ]) {
        const before = chrome.pageErrors.length
        await chrome.evaluate(`location.hash = ${JSON.stringify(route)}`)
        await delay(2500)
        const state = await routeState(chrome)
        const file = path.join(outDir, `route-${route.replace(/[#/]/g, '')}.png`)
        await chrome.screenshot(file)
        const routeFailures = []
        if (state.scrollWidth > state.innerWidth + 1)
          routeFailures.push(`horizontal overflow ${state.scrollWidth} > ${state.innerWidth}`)
        if (!state.tabbar || !state.tabbar.visible)
          routeFailures.push('mobile tab bar is not visible')
        if (chrome.pageErrors.length > before)
          routeFailures.push(`page errors: ${chrome.pageErrors.length - before}`)
        routes.push({
          route,
          ...state,
          failures: routeFailures,
          screenshot: file,
        })
        failures.push(...routeFailures.map(failure => `${route}: ${failure}`))
      }
    }

    const consoleErrors = await chrome.consoleErrors()
    const apiErrors = consoleErrors.filter(isApiConsoleError)
    const codeErrors = consoleErrors.filter(error => !isApiConsoleError(error))
    if (codeErrors.length > 0)
      failures.push(`console errors: ${codeErrors.length}`)

    const report = {
      browser: `Chromium ${CHROME70.version}`,
      target,
      boot,
      login,
      routes,
      pageErrors: chrome.pageErrors,
      consoleErrors: codeErrors,
      apiErrors,
      failedRequests: chrome.failedRequests,
      failures,
      screenshots: outDir,
    }
    await writeFile(path.join(outDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)

    console.log(`Chrome 70 UI check (${report.browser})`)
    console.log(`  target: ${target}`)
    console.log(`  boot:   ${boot.appChildren > 0
      ? 'ok'
      : 'failed'}, ${boot.innerWidth}x${boot.innerHeight}, ${boot.text.slice(0, 40).replace(/\n/g, ' ')}`)
    console.log(`  login:  ${login.status}${login.hash
      ? ` (${login.hash})`
      : ''}${login.reason
      ? ` - ${login.reason}`
      : ''}`)
    for (const route of routes) {
      console.log(`  ${route.route.padEnd(12)} ${route.failures.length === 0
        ? 'ok'
        : route.failures.join('; ')}`)
    }
    console.log(`  api console errors ignored: ${apiErrors.length}`)
    console.log(`  report: ${path.join(outDir, 'report.json')}`)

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
    await chrome.close().catch(() => {})
    if (server)
      server.child.kill('SIGKILL')
  }
}

main().catch((error) => {
  console.error('ui check crashed', error)
  process.exit(1)
})
