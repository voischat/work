import { Buffer } from 'node:buffer'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import net from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 9; Pixel 3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.110 Mobile Safari/537.36'

const CONSOLE_CAPTURE = `(function () {
  window.__consoleErrors = [];
  var describe = function (value, depth) {
    depth = depth || 0;
    try {
      if (value === null || value === undefined) return String(value);
      if (typeof value === 'string') return value;
      if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'symbol') return String(value);
      if (value instanceof Error) return value.name + ': ' + value.message + '\\n' + (value.stack || '');
      if (Array.isArray(value)) return '[' + value.slice(0, 5).map(function (item) { return depth < 2 ? describe(item, depth + 1) : typeof item; }).join(', ') + ']';
      var tag = Object.prototype.toString.call(value);
      if (depth >= 2) return tag;
      var keys = Object.keys(value);
      var parts = [];
      for (var i = 0; i < keys.length && i < 8; i++) {
        try {
          var item = value[keys[i]];
          parts.push(keys[i] + '=' + (item && typeof item === 'object' ? Object.prototype.toString.call(item) : describe(item, depth + 1)));
        } catch (error) { parts.push(keys[i] + '=<throws>'); }
      }
      return tag + '{' + parts.join(', ') + '}';
    } catch (error) { return '<unserializable ' + typeof value + '>'; }
  };
  var original = console.error;
  console.error = function () {
    var args = Array.prototype.slice.call(arguments);
    window.__consoleErrors.push(args.map(function (arg) { return describe(arg, 0); }).join(' | '));
    return original.apply(console, args);
  };
  window.addEventListener('unhandledrejection', function (event) {
    window.__consoleErrors.push('unhandledrejection: ' + describe(event.reason, 0));
  });
})()`

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

class Connection {
  constructor(url) {
    this.socket = new WebSocket(url)
    this.nextId = 0
    this.pending = new Map()
    this.listeners = new Map()
    this.ready = new Promise((resolve, reject) => {
      this.socket.onopen = resolve
      this.socket.onerror = reject
    })
    this.socket.onmessage = (event) => {
      const message = JSON.parse(event.data)
      if (message.id) {
        const pending = this.pending.get(message.id)
        if (!pending)
          return
        this.pending.delete(message.id)
        if (message.error)
          pending.reject(new Error(`${message.error.message} (${pending.method})`))
        else
          pending.resolve(message.result)
        return
      }
      for (const listener of this.listeners.get(message.method) ?? [])
        listener(message.params)
    }
  }

  async send(method, params = {}) {
    await this.ready
    const id = ++this.nextId
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method })
      this.socket.send(JSON.stringify({ id, method, params }))
    })
  }

  on(method, listener) {
    if (!this.listeners.has(method))
      this.listeners.set(method, [])
    this.listeners.get(method).push(listener)
  }

  close() {
    this.socket.close()
  }
}

async function waitForPort(port, timeoutMs = 30000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const open = await new Promise((resolve) => {
      const socket = net.connect({ port, host: '127.0.0.1' })
      socket.once('connect', () => {
        socket.destroy()
        resolve(true)
      })
      socket.once('error', () => resolve(false))
    })
    if (open)
      return
    await delay(200)
  }
  throw new Error(`preview server did not open port ${port}`)
}

class Chrome70 {
  constructor(process, connection, profile) {
    this.process = process
    this.connection = connection
    this.profile = profile
    this.pageErrors = []
    this.failedRequests = []
  }

  async init() {
    const { connection } = this
    connection.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
      const description = exceptionDetails.exception?.description ?? exceptionDetails.exception?.value ?? exceptionDetails.text
      this.pageErrors.push(String(description).split('\n').slice(0, 4).join('\n'))
    })
    connection.on('Network.loadingFailed', ({ errorText, type, blockedReason }) => {
      this.failedRequests.push(`${errorText} ${type}${blockedReason
        ? ` ${blockedReason}`
        : ''}`)
    })

    await connection.send('Page.enable')
    await connection.send('Runtime.enable')
    await connection.send('Network.enable')
    await connection.send('Log.enable')
    await connection.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 3,
      mobile: true,
    })
    await connection.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await connection.send('Emulation.setUserAgentOverride', { userAgent: ANDROID_UA, platform: 'Linux armv8l' })
    await connection.send('Page.addScriptToEvaluateOnNewDocument', { source: CONSOLE_CAPTURE })
  }

  async navigate(url, timeoutMs = 20000) {
    const loaded = new Promise(resolve => this.connection.on('Page.loadEventFired', resolve))
    await this.connection.send('Page.navigate', { url })
    await Promise.race([
      loaded,
      delay(timeoutMs),
    ])
  }

  async evaluate(expression) {
    const result = await this.connection.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    return result.result.value
  }

  async waitFor(expression, timeoutMs = 20000) {
    const started = Date.now()
    while (Date.now() - started < timeoutMs) {
      if (await this.evaluate(expression))
        return true
      await delay(200)
    }
    return false
  }

  async rect(expression) {
    return this.evaluate(`(function () {
      var el = ${expression};
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`)
  }

  async clickAt(rect) {
    for (const type of ['mousePressed', 'mouseReleased']) {
      await this.connection.send('Input.dispatchMouseEvent', {
        type,
        x: rect.x,
        y: rect.y,
        button: 'left',
        clickCount: 1,
      })
    }
  }

  async click(selector) {
    const rect = await this.rect(`document.querySelector(${JSON.stringify(selector)})`)
    if (!rect)
      throw new Error(`element not found: ${selector}`)
    await this.clickAt(rect)
  }

  async clickByText(selector, text) {
    const rect = await this.evaluate(`(function () {
      var els = Array.prototype.slice.call(document.querySelectorAll(${JSON.stringify(selector)}));
      var el = els.filter(function (candidate) { return (candidate.innerText || '').indexOf(${JSON.stringify(text)}) >= 0; })[0];
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`)
    if (!rect)
      throw new Error(`element not found: ${selector} containing ${text}`)
    await this.clickAt(rect)
  }

  async fill(selector, value) {
    await this.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`)
    await this.connection.send('Input.insertText', { text: value })
  }

  async screenshot(file) {
    const capture = await this.connection.send('Page.captureScreenshot', { format: 'png' })
    await writeFile(file, Buffer.from(capture.data, 'base64'))
  }

  async consoleErrors() {
    return (await this.evaluate('window.__consoleErrors || []')) ?? []
  }

  async close() {
    this.connection.close()
    this.process.kill('SIGKILL')
    await rm(this.profile, { recursive: true, force: true }).catch(() => {})
  }
}

export async function launchBrowser(executablePath) {
  const profile = await mkdtemp(path.join(tmpdir(), 'weila-chrome70-'))
  const child = spawn(executablePath, [
    '--headless',
    '--disable-gpu',
    '--no-sandbox',
    '--ignore-certificate-errors',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--disable-extensions',
    '--mute-audio',
    'about:blank',
  ], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  const started = Date.now()
  let port
  while (!port && Date.now() - started < 20000) {
    try {
      const text = await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')
      port = text.trim().split('\n')[0]
    }
    catch {
      await delay(200)
    }
  }
  if (!port)
    throw new Error('Chromium 70 did not open a DevTools port')

  const targetStarted = Date.now()
  let target
  while (!target && Date.now() - targetStarted < 10000) {
    const response = await fetch(`http://127.0.0.1:${port}/json/list`)
    const targets = await response.json()
    target = targets.find(candidate => candidate.type === 'page')
    if (!target)
      await delay(200)
  }
  if (!target)
    throw new Error('Chromium 70 exposed no page target')

  const chrome = new Chrome70(child, new Connection(target.webSocketDebuggerUrl), profile)
  await chrome.init()
  return chrome
}

export { waitForPort }
