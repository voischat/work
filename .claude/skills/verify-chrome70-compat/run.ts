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

    let message: Record<string, unknown> | null = null
    if (login.status === 'ok') {
      await chrome.evaluate(`location.hash = '#/workbench/message'`)
      const sessionsReady = await chrome.waitFor('document.querySelectorAll(".session-list-item").length > 0', 30000)
      const sessionCount = await chrome.evaluate<number>('document.querySelectorAll(".session-list-item").length')
      if (!sessionsReady || sessionCount < 1) {
        failures.push('message: session list is empty')
      }
      else {
        const sessionRect = await chrome.rect('document.querySelector(".session-list-item")')
        if (sessionRect)
          await chrome.clickAt(sessionRect)
        await delay(6000)
        const chat = await chrome.evaluate<any>(`(function () {
          var rows = Array.prototype.slice.call(document.querySelectorAll('[data-msg-id]'));
          var heights = rows.map(function (row) { return Math.round(row.getBoundingClientRect().height) });
          var list = rows[0] ? rows[0].parentElement : null;
          var composer = document.querySelector('.wl-chat-composer textarea, .wl-chat-composer input, textarea, input[placeholder*="输入消息"]');
          return {
            rows: rows.length,
            minRowHeight: heights.length ? Math.min.apply(null, heights) : 0,
            scrollHeight: list ? list.scrollHeight : 0,
            clientHeight: list ? list.clientHeight : 0,
            composer: !!composer,
            text: ((document.getElementById('app') || {}).innerText || '').slice(0, 200),
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: innerWidth
          };
        })()`)
        const chatFailures: string[] = []
        if (chat.rows < 1)
          chatFailures.push('no messages rendered')
        if (chat.minRowHeight < 40)
          chatFailures.push(`message rows collapsed to ${chat.minRowHeight}px`)
        if (!chat.composer)
          chatFailures.push('composer input missing')
        if (chat.scrollHeight <= chat.clientHeight)
          chatFailures.push('message list does not scroll')
        if (chat.scrollWidth > chat.innerWidth + 1)
          chatFailures.push('horizontal overflow')
        if (/SDK (?:登录|加载)失败|SDK 初始化中/.test(chat.text))
          chatFailures.push('SDK did not initialize')
        await chrome.resetPointer()
        const chatFile = path.join(outDir, 'chat.png')
        await chrome.screenshot(chatFile)
        const individual: Record<string, unknown> = {
          sessionCount,
          ...chat,
          failures: chatFailures,
          screenshot: chatFile,
        }
        message = individual
        failures.push(...chatFailures.map(failure => `message: ${failure}`))

        await chrome.evaluate(`location.hash = '#/workbench'`)
        await delay(800)
        await chrome.evaluate(`location.hash = '#/workbench/message'`)
        await chrome.waitFor('document.querySelectorAll(".session-list-item").length > 0', 30000)
        await delay(1500)
        const groupRect = await chrome.rect('Array.prototype.slice.call(document.querySelectorAll(".session-list-item")).pop()')
        if (groupRect) {
          await chrome.clickAt(groupRect)
          await delay(6000)
          const group = await chrome.evaluate<any>(`(function () {
            var rows = Array.prototype.slice.call(document.querySelectorAll('[data-msg-id]'));
            var heights = rows.map(function (row) { return Math.round(row.getBoundingClientRect().height) });
            return {
              rows: rows.length,
              minRowHeight: heights.length ? Math.min.apply(null, heights) : 0,
              images: document.querySelectorAll('[data-msg-id] img').length,
              text: ((document.getElementById('app') || {}).innerText || '').slice(0, 200)
            };
          })()`)
          const groupFailures: string[] = []
          if (group.rows < 1)
            groupFailures.push('no group messages rendered')
          if (group.minRowHeight < 40)
            groupFailures.push(`group message rows collapsed to ${group.minRowHeight}px`)
          if (group.images < 1)
            groupFailures.push('group image messages did not render')
          await chrome.resetPointer()
          const groupFile = path.join(outDir, 'chat-group.png')
          await chrome.screenshot(groupFile)
          individual.group = { ...group, failures: groupFailures, screenshot: groupFile }
          failures.push(...groupFailures.map(failure => `message group: ${failure}`))
        }
      }
    }

    let appPage: Record<string, unknown> | null = null
    let tallModal: Record<string, unknown> | null = null
    if (login.status === 'ok') {
      await chrome.evaluate(`location.hash = '#/workbench/application'`)
      const createReady = await chrome.waitFor('Array.prototype.some.call(document.querySelectorAll("button"), function (button) { return (button.innerText || "").trim() === "创建应用" })', 20000)
      if (!createReady) {
        failures.push('application: create button not found')
      }
      else {
        await chrome.waitFor('!!document.querySelector(".data-table-card-actions button")', 20000)
        const appState = await chrome.evaluate<any>(`(function () {
          var actions = document.querySelector('.data-table-card-actions');
          var button = actions ? actions.querySelector('button') : null;
          var actionsRect = actions ? actions.getBoundingClientRect() : null;
          var buttonRect = button ? button.getBoundingClientRect() : null;
          return {
            deleteText: button ? (button.innerText || '').trim() : '',
            danger: button ? String(button.className).indexOf('ui-btn-intent-danger') >= 0 : false,
            rightAligned: !!(actionsRect && buttonRect && actionsRect.right - buttonRect.right <= 8)
          };
        })()`)
        const appFailures: string[] = []
        if (!appState.deleteText)
          appFailures.push('delete action is missing')
        if (!appState.danger)
          appFailures.push('delete action is not using the danger intent')
        if (!appState.rightAligned)
          appFailures.push('delete action is not right aligned')
        await chrome.resetPointer()
        const appFile = path.join(outDir, 'application.png')
        await chrome.screenshot(appFile)
        await chrome.clickByText('button', '创建应用')
        await delay(1200)
        const modal = await chrome.evaluate<any>(`(function () {
          var content = document.querySelector('[data-slot=dialog-content]');
          var body = document.querySelector('.ui-modal-body');
          if (!content) return null;
          var contentRect = content.getBoundingClientRect();
          var bodyRect = body ? body.getBoundingClientRect() : null;
          var control = document.querySelector('.ui-form-item-actions .ui-form-item-control');
          var submit = control ? control.querySelector('.ui-btn') : null;
          var controlRect = control ? control.getBoundingClientRect() : null;
          var submitRect = submit ? submit.getBoundingClientRect() : null;
          return {
            height: Math.round(contentRect.height),
            maxHeight: getComputedStyle(content).maxHeight,
            bodyHeight: bodyRect ? Math.round(bodyRect.height) : 0,
            action: controlRect && submitRect ? {
              rightGap: Math.round(controlRect.right - submitRect.right),
              submitWidth: Math.round(submitRect.width),
              controlWidth: Math.round(controlRect.width)
            } : null
          };
        })()`)
        if (!modal) {
          appFailures.push('create modal did not open')
        }
        else {
          if (modal.maxHeight === 'none')
            appFailures.push('modal has no max height')
          if (modal.height < 150)
            appFailures.push(`modal collapsed to ${modal.height}px`)
          if (modal.bodyHeight < 100)
            appFailures.push(`modal body collapsed to ${modal.bodyHeight}px`)
          if (modal.action) {
            if (modal.action.rightGap > 1)
              appFailures.push('modal action is not right aligned')
            if (modal.action.submitWidth >= modal.action.controlWidth)
              appFailures.push('modal action is full width')
          }
        }
        await chrome.resetPointer()
        const modalFile = path.join(outDir, 'application-modal.png')
        await chrome.screenshot(modalFile)
        await chrome.evaluate(`(function () { var close = document.querySelector('.ui-modal-close'); if (close) close.click() })()`)
        await delay(600)
        appPage = {
          ...appState,
          modal,
          failures: appFailures,
          screenshots: [appFile, modalFile],
        }
        failures.push(...appFailures.map(failure => `application: ${failure}`))
      }

      await chrome.evaluate(`location.hash = '#/contact/member'`)
      await delay(6000)
      const cardActions = await chrome.evaluate<any>(`(function () {
        var actions = document.querySelector('.data-table-card-actions');
        var buttons = actions ? Array.prototype.slice.call(actions.querySelectorAll('button')) : [];
        var actionsRect = actions ? actions.getBoundingClientRect() : null;
        var last = buttons[buttons.length - 1];
        var lastRect = last ? last.getBoundingClientRect() : null;
        return {
          justify: actions ? getComputedStyle(actions).justifyContent : null,
          rightGap: actionsRect && lastRect ? Math.round(actionsRect.right - lastRect.right) : null
        };
      })()`)
      if (cardActions.justify !== 'flex-end')
        failures.push('table card actions are not right aligned')
      if (cardActions.rightGap != null && cardActions.rightGap > 1)
        failures.push('table card actions leave a right gap')
      const editReady = await chrome.evaluate<boolean>('Array.prototype.some.call(document.querySelectorAll("button"), function (button) { return (button.innerText || "").trim() === "编辑" })')
      if (editReady) {
        await chrome.clickByText('button', '编辑')
        await delay(1500)
        const tall = await chrome.evaluate<any>(`(function () {
          var content = document.querySelector('[data-slot=dialog-content]');
          var body = document.querySelector('.ui-modal-body');
          if (!content) return null;
          var contentRect = content.getBoundingClientRect();
          var bodyRect = body ? body.getBoundingClientRect() : null;
          return {
            height: Math.round(contentRect.height),
            maxHeight: getComputedStyle(content).maxHeight,
            bodyHeight: bodyRect ? Math.round(bodyRect.height) : 0,
            viewportHeight: innerHeight
          };
        })()`)
        const tallFailures: string[] = []
        if (!tall) {
          tallFailures.push('member modal did not open')
        }
        else {
          if (tall.maxHeight === 'none')
            tallFailures.push('modal has no max height')
          if (tall.bodyHeight < 200)
            tallFailures.push(`modal body collapsed to ${tall.bodyHeight}px`)
          if (tall.height > tall.viewportHeight)
            tallFailures.push('modal exceeds the viewport')
        }
        await chrome.resetPointer()
        const tallFile = path.join(outDir, 'member-modal.png')
        await chrome.screenshot(tallFile)
        await chrome.evaluate(`(function () { var close = document.querySelector('.ui-modal-close'); if (close) close.click() })()`)
        tallModal = { ...tall, failures: tallFailures, screenshot: tallFile }
        failures.push(...tallFailures.map(failure => `member modal: ${failure}`))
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
      message,
      appPage,
      tallModal,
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
    if (message) {
      console.log(`  message: sessions ${message.sessionCount}, rows ${message.rows}, min row ${message.minRowHeight}px, composer ${message.composer ? 'ok' : 'missing'}`)
      const group = message.group as { rows: number, images: number, minRowHeight: number } | undefined
      if (group)
        console.log(`  group:   rows ${group.rows}, images ${group.images}, min row ${group.minRowHeight}px`)
      for (const failure of message.failures as string[]) console.log(`    ${failure}`)
    }
    if (appPage) {
      const modal = appPage.modal as { height: number, bodyHeight: number } | null
      console.log(`  app:     delete ${appPage.deleteText}, danger ${appPage.danger}, right aligned ${appPage.rightAligned}`)
      if (modal) {
        console.log(`  modal:   ${modal.height}px, body ${modal.bodyHeight}px, action ${(modal as any).action
          ? `${(modal as any).action.submitWidth}/${(modal as any).action.controlWidth}px gap ${(modal as any).action.rightGap}`
          : 'n/a'}`)
      }
      for (const failure of appPage.failures as string[]) console.log(`    ${failure}`)
    }
    if (tallModal) {
      console.log(`  tall modal: ${tallModal.height}px, body ${tallModal.bodyHeight}px`)
      for (const failure of tallModal.failures as string[]) console.log(`    ${failure}`)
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
