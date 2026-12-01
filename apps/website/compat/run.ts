import type { LoginResult } from './harness.ts'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import {
  artifactsDir,
  CHROME70,
  cliOption,
  delay,
  launchChrome,
  login as loginWithQa,
  open,
  resolveTarget,
} from './harness.ts'

interface BootState {
  href: string
  title: string
  appChildren: number
  text: string
  innerWidth: number
  innerHeight: number
  scrollWidth: number
  features: Record<string, string>
}

type LoginState = LoginResult | { status: 'skipped', reason: string }

interface RouteState {
  hash: string
  scrollWidth: number
  innerWidth: number
  scrollHeight: number
  text: string
  tabbar: { visible: boolean, height: number } | null
}

const port = Number(cliOption('--port', '4173'))
const url = cliOption('--url', '')
const outDir = path.resolve(cliOption('--out', artifactsDir('ui')))
const account = process.env.WEILA_QA_ACCOUNT
const password = process.env.WEILA_QA_PASSWORD
const isApiConsoleError = (text: string): boolean => /errcode=/.test(text) || /request=https?:\/\//.test(text) || /\/v[12]\//.test(text)

function bootState(chrome: Awaited<ReturnType<typeof launchChrome>>): Promise<BootState> {
  return chrome.evaluate<BootState>(`(function () {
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

function routeState(chrome: Awaited<ReturnType<typeof launchChrome>>): Promise<RouteState> {
  return chrome.evaluate<RouteState>(`(function () {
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

async function main(): Promise<void> {
  await mkdir(outDir, { recursive: true })
  const { target, server } = await resolveTarget({ url, port })
  const chrome = await launchChrome()
  const failures: string[] = []

  try {
    const mounted = await open(chrome, target)
    await delay(1500)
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

    const login: LoginState = account && password && mounted
      ? await loginWithQa(chrome, account, password)
      : {
          status: 'skipped',
          reason: account && password
            ? 'app did not mount'
            : 'WEILA_QA_ACCOUNT and WEILA_QA_PASSWORD are not set',
        }
    if (login.status === 'ok' || login.status === 'failed') {
      await chrome.screenshot(path.join(outDir, 'login.png'))
      if (login.status !== 'ok')
        failures.push('login did not reach #/home')
    }

    const routes: Array<RouteState & { route: string, failures: string[], screenshot: string }> = []
    if (login.status === 'ok') {
      for (const route of [
        '#/home',
        '#/contact',
        '#/workbench',
        '#/workbench/message',
        '#/message',
      ]) {
        const before = chrome.pageErrors.length
        await chrome.evaluate(`location.hash = ${JSON.stringify(route)}`)
        await delay(route === '#/workbench/message'
          ? 8000
          : 2500)
        const state = await routeState(chrome)
        const file = path.join(outDir, `route-${route.replace(/[#/]/g, '')}.png`)
        await chrome.screenshot(file)
        const routeFailures: string[] = []
        if (state.scrollWidth > state.innerWidth + 1)
          routeFailures.push(`horizontal overflow ${state.scrollWidth} > ${state.innerWidth}`)
        if (!state.tabbar || !state.tabbar.visible)
          routeFailures.push('mobile tab bar is not visible')
        if (chrome.pageErrors.length > before)
          routeFailures.push(`page errors: ${chrome.pageErrors.length - before}`)
        if (/SDK (?:登录|加载)失败|SDK 初始化中/.test(state.text))
          routeFailures.push('SDK did not finish initializing')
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
    const loginHash = 'hash' in login
      ? ` (${login.hash})`
      : ''
    const loginReason = 'reason' in login
      ? ` - ${login.reason}`
      : ''
    console.log(`  login:  ${login.status}${loginHash}${loginReason}`)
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
    server?.child.kill('SIGKILL')
  }
}

main().catch((error) => {
  console.error('ui check crashed', error)
  process.exit(1)
})
