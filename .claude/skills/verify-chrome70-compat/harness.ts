import type { ChildProcess } from 'node:child_process'
import { Buffer } from 'node:buffer'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { chmod, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

export interface Chrome70Build {
  revision: number
  version: string
  zipSha256: string
}

export const CHROME70: Chrome70Build = {
  revision: 587811,
  version: '70.0.3538.0',
  zipSha256: '2878816a49e2eeaac4f9e689d05668eb51d0e5e0d1c071756d3a4dfcf35cfcd0',
}

export interface PreviewServer {
  child: ChildProcess
  log: () => string
}

export interface RouteCapture {
  name: string
  route: string
  file: string
}

export interface LoginResult {
  status: 'ok' | 'failed'
  hash: string
  text: string
}

export interface Point {
  x: number
  y: number
}

interface CdpMessage {
  id?: number
  method?: string
  params?: any
  result?: any
  error?: { message: string }
}

interface CdpPending {
  resolve: (value: any) => void
  reject: (error: Error) => void
  method: string
}

type CdpListener = (params: any) => void

const CACHE_ROOT = path.join(homedir(), '.cache', 'weila-compat', `chromium-${CHROME70.revision}`)
const SNAPSHOTS = 'https://commondatastorage.googleapis.com/chromium-browser-snapshots'
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 9; Pixel 3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.110 Mobile Safari/537.36'
const MOTION_OFF = `(function () {
  var css = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important;caret-color:transparent!important}::-webkit-scrollbar{width:0!important;height:0!important}.ui-toast-region{display:none!important}';
  var add = function () {
    var style = document.createElement('style');
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add);
  else add();
})()`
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

const appDir = path.resolve(import.meta.dirname, '../../../apps/website')

export const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms))

export function cliOption(name: string, fallback: string): string {
  const index = process.argv.indexOf(name)
  return index >= 0 && process.argv[index + 1]
    ? process.argv[index + 1]!
    : fallback
}

export function artifactsDir(prefix: string): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  return path.resolve(import.meta.dirname, 'artifacts', `${prefix}-${stamp}`)
}

function platformArchive(): { url: string, zip: string, binary: string } {
  if (process.platform !== 'darwin')
    throw new Error('The pinned Chrome 70 build is macOS-only. Add the Linux snapshot revision and sha256 before running this gate in CI.')
  return {
    url: `${SNAPSHOTS}/Mac/${CHROME70.revision}/chrome-mac.zip`,
    zip: 'chrome-mac.zip',
    binary: path.join('chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
  }
}

function runCommand(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stderr = ''
    child.stderr?.on('data', (chunk) => {
      stderr += chunk
    })
    child.on('error', reject)
    child.on('close', code => code === 0
      ? resolve()
      : reject(new Error(`${command} exited ${code}: ${stderr}`)))
  })
}

async function sha256(file: string): Promise<string> {
  const hash = createHash('sha256')
  hash.update(await readFile(file))
  return hash.digest('hex')
}

async function download(url: string, file: string): Promise<void> {
  const response = await fetch(url)
  if (!response.ok)
    throw new Error(`Failed to download ${url}: ${response.status}`)
  await pipeline(Readable.fromWeb(response.body as any), createWriteStream(file))
}

export async function ensureChrome70(): Promise<string> {
  if (process.env.CHROME70_PATH)
    return process.env.CHROME70_PATH

  const archive = platformArchive()
  const binaryPath = path.join(CACHE_ROOT, archive.binary)
  if (await stat(binaryPath).catch(() => null))
    return binaryPath

  await mkdir(CACHE_ROOT, { recursive: true })
  const zipPath = path.join(CACHE_ROOT, archive.zip)
  const existing = await stat(zipPath).catch(() => null)
  if (!existing || await sha256(zipPath) !== CHROME70.zipSha256) {
    await rm(zipPath, { force: true })
    console.error(`downloading Chromium ${CHROME70.version} (revision ${CHROME70.revision})`)
    await download(archive.url, zipPath)
  }

  const digest = await sha256(zipPath)
  if (digest !== CHROME70.zipSha256) {
    await rm(zipPath, { force: true })
    throw new Error(`Chromium zip sha256 mismatch: ${digest}`)
  }

  await runCommand('unzip', ['-q', '-o', zipPath, '-d', CACHE_ROOT])
  await chmod(binaryPath, 0o755)
  return binaryPath
}

async function waitForPort(port: number, timeoutMs = 30000): Promise<void> {
  const net = await import('node:net')
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const open = await new Promise<boolean>((resolve) => {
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

class Connection {
  private readonly socket: WebSocket
  private nextId = 0
  private readonly pending = new Map<number, CdpPending>()
  private readonly listeners = new Map<string, CdpListener[]>()
  private readonly ready: Promise<void>

  constructor(url: string) {
    this.socket = new WebSocket(url)
    this.ready = new Promise((resolve, reject) => {
      this.socket.onopen = () => resolve()
      this.socket.onerror = () => reject(new Error('websocket error'))
    })
    this.socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data)) as CdpMessage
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
      if (message.method) {
        for (const listener of this.listeners.get(message.method) ?? [])
          listener(message.params)
      }
    }
  }

  async send(method: string, params: Record<string, unknown> = {}): Promise<any> {
    await this.ready
    const id = ++this.nextId
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method })
      this.socket.send(JSON.stringify({ id, method, params }))
    })
  }

  on(method: string, listener: CdpListener): void {
    const listeners = this.listeners.get(method) ?? []
    listeners.push(listener)
    this.listeners.set(method, listeners)
  }

  close(): void {
    this.socket.close()
  }
}

export class Chrome {
  readonly pageErrors: string[] = []
  readonly failedRequests: string[] = []
  private readonly child: ChildProcess
  private readonly connection: Connection
  private readonly profile: string
  private readonly ownsProfile: boolean

  constructor(child: ChildProcess, connection: Connection, profile: string, ownsProfile: boolean) {
    this.child = child
    this.connection = connection
    this.profile = profile
    this.ownsProfile = ownsProfile
  }

  async init(): Promise<void> {
    this.connection.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
      const description = exceptionDetails.exception?.description ?? exceptionDetails.exception?.value ?? exceptionDetails.text
      this.pageErrors.push(String(description).split('\n').slice(0, 4).join('\n'))
    })
    this.connection.on('Network.loadingFailed', ({ errorText, type, blockedReason }) => {
      this.failedRequests.push(`${errorText} ${type}${blockedReason
        ? ` ${blockedReason}`
        : ''}`)
    })

    await this.connection.send('Page.enable')
    await this.connection.send('Runtime.enable')
    await this.connection.send('Network.enable')
    await this.connection.send('Log.enable')
    await this.connection.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 3,
      mobile: true,
    })
    await this.connection.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await this.connection.send('Emulation.setUserAgentOverride', { userAgent: ANDROID_UA, platform: 'Linux armv8l' })
    await this.connection.send('Page.addScriptToEvaluateOnNewDocument', { source: CONSOLE_CAPTURE })
  }

  addInitScript(source: string): Promise<void> {
    return this.connection.send('Page.addScriptToEvaluateOnNewDocument', { source })
  }

  async navigate(url: string, timeoutMs = 20000): Promise<void> {
    const loaded = new Promise<void>(resolve => this.connection.on('Page.loadEventFired', () => resolve()))
    await this.connection.send('Page.navigate', { url })
    await Promise.race([
      loaded,
      delay(timeoutMs),
    ])
  }

  async evaluate<T = any>(expression: string): Promise<T> {
    const result = await this.connection.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }) as { result: { value: T } }
    return result.result.value
  }

  async waitFor(expression: string, timeoutMs = 20000): Promise<boolean> {
    const started = Date.now()
    while (Date.now() - started < timeoutMs) {
      if (await this.evaluate<boolean>(expression))
        return true
      await delay(200)
    }
    return false
  }

  async rect(expression: string): Promise<Point | null> {
    return this.evaluate<Point | null>(`(function () {
      var el = ${expression};
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`)
  }

  async clickAt(point: Point): Promise<void> {
    for (const type of ['mousePressed', 'mouseReleased']) {
      await this.connection.send('Input.dispatchMouseEvent', {
        type,
        x: point.x,
        y: point.y,
        button: 'left',
        clickCount: 1,
      })
    }
  }

  async click(selector: string): Promise<void> {
    const point = await this.rect(`document.querySelector(${JSON.stringify(selector)})`)
    if (!point)
      throw new Error(`element not found: ${selector}`)
    await this.clickAt(point)
  }

  async clickByText(selector: string, text: string): Promise<void> {
    const point = await this.evaluate<Point | null>(`(function () {
      var els = Array.prototype.slice.call(document.querySelectorAll(${JSON.stringify(selector)}));
      var el = els.filter(function (candidate) {
        var rect = candidate.getBoundingClientRect();
        return (candidate.innerText || '').indexOf(${JSON.stringify(text)}) >= 0 && rect.width > 0 && rect.height > 0;
      })[0];
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`)
    if (!point)
      throw new Error(`element not found: ${selector} containing ${text}`)
    await this.clickAt(point)
  }

  async fill(selector: string, value: string): Promise<void> {
    await this.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`)
    await this.connection.send('Input.insertText', { text: value })
  }

  async resetPointer(): Promise<void> {
    await this.connection.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: 1,
      y: 1,
      button: 'none',
    })
  }

  async screenshot(file: string): Promise<void> {
    const capture = await this.connection.send('Page.captureScreenshot', { format: 'png' }) as { data: string }
    await writeFile(file, Buffer.from(capture.data, 'base64'))
  }

  consoleErrors(): Promise<string[]> {
    return this.evaluate<string[]>('window.__consoleErrors || []')
  }

  async close(): Promise<void> {
    this.connection.close()
    this.child.kill('SIGKILL')
    if (this.ownsProfile)
      await rm(this.profile, { recursive: true, force: true }).catch(() => {})
  }
}

export async function launchChrome(executablePath?: string, profileDir?: string): Promise<Chrome> {
  const binary = executablePath ?? await ensureChrome70()
  const profile = profileDir ?? await mkdtemp(path.join(tmpdir(), 'weila-chrome70-'))
  if (profileDir) {
    for (const name of [
      'DevToolsActivePort',
      'SingletonLock',
      'SingletonSocket',
      'SingletonCookie',
    ])
      await rm(path.join(profile, name), { force: true }).catch(() => {})
  }
  const child = spawn(binary, [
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
  let port = ''
  while (!port && Date.now() - started < 20000) {
    try {
      const text = await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')
      port = text.trim().split('\n')[0] ?? ''
    }
    catch {
      await delay(200)
    }
  }
  if (!port)
    throw new Error('Chromium 70 did not open a DevTools port')

  const targetStarted = Date.now()
  let target: { webSocketDebuggerUrl: string } | undefined
  while (!target && Date.now() - targetStarted < 10000) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`)
      const targets = await response.json() as Array<{ type: string, webSocketDebuggerUrl: string }>
      target = targets.find(candidate => candidate.type === 'page')
    }
    catch {}
    if (!target)
      await delay(200)
  }
  if (!target)
    throw new Error('Chromium 70 exposed no page target')

  const chrome = new Chrome(child, new Connection(target.webSocketDebuggerUrl), profile, !profileDir)
  await chrome.init()
  return chrome
}

async function startPreview(port: number): Promise<PreviewServer> {
  if (!await stat(path.join(appDir, 'dist', 'index.html')).catch(() => null))
    throw new Error('dist/index.html is missing; run pnpm build:web first')

  const child = spawn(path.join(appDir, 'node_modules/.bin/vite'), [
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
  child.stdout?.on('data', (chunk) => {
    log += chunk
  })
  child.stderr?.on('data', (chunk) => {
    log += chunk
  })
  await waitForPort(port)
  return {
    child,
    log: () => log,
  }
}

export async function resolveTarget(options: { url: string, port: number }): Promise<{ target: string, server: PreviewServer | null }> {
  if (options.url)
    return { target: options.url, server: null }
  if (await waitForPort(options.port, 300).then(() => true, () => false))
    throw new Error(`port ${options.port} is already in use; pass --url to reuse that server or --port to pick another`)
  const server = await startPreview(options.port)
  return { target: `https://127.0.0.1:${options.port}/`, server }
}

export function installMotionOff(chrome: Chrome): Promise<void> {
  return chrome.addInitScript(MOTION_OFF)
}

async function settle(chrome: Chrome, extraMs = 1500): Promise<void> {
  await chrome.evaluate('(function () { if (document.fonts && document.fonts.ready) return document.fonts.ready.then(function () { return true }); return true })()')
  await delay(extraMs)
  await chrome.evaluate('window.scrollTo(0, 0)')
}

export async function open(chrome: Chrome, url: string): Promise<boolean> {
  await chrome.navigate(url)
  const mounted = await chrome.waitFor('document.getElementById("app") && document.getElementById("app").children.length > 0', 20000)
  await settle(chrome)
  return mounted
}

export async function login(chrome: Chrome, account: string, password: string): Promise<LoginResult> {
  await chrome.fill('input[name=account]', account)
  await chrome.fill('input[type=password]', password)
  const consent = await chrome.evaluate<{ found: boolean, checked: boolean, x: number, y: number }>(`(function () {
    var boxes = Array.prototype.slice.call(document.querySelectorAll('.ui-checkbox'));
    var box = boxes.filter(function (candidate) { return (candidate.innerText || '').indexOf('我已阅读') >= 0; })[0];
    if (!box) return { found: false };
    var input = box.querySelector('input[type=checkbox]');
    var checked = box.getAttribute('data-state') === 'checked' || box.getAttribute('aria-checked') === 'true' || !!(input && input.checked);
    var r = box.getBoundingClientRect();
    return { found: true, checked: checked, x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)
  if (consent.found && !consent.checked)
    await chrome.clickAt({ x: consent.x, y: consent.y })
  await chrome.click('button[type=submit]')
  const reached = await chrome.waitFor('location.hash === "#/home"', 25000)
  await settle(chrome)
  return {
    status: reached ? 'ok' : 'failed',
    hash: await chrome.evaluate<string>('location.hash'),
    text: await chrome.evaluate<string>('(document.getElementById("app") ? document.getElementById("app").innerText : "").slice(0, 160)'),
  }
}

export async function captureRoutes(chrome: Chrome, outDir: string, prefix: string, routes: string[]): Promise<RouteCapture[]> {
  const captures: RouteCapture[] = []
  for (const route of routes) {
    await chrome.evaluate(`location.hash = ${JSON.stringify(route)}`)
    await settle(chrome)
    const name = route.replace(/^#\//, '').replace(/\//g, '-') || 'home'
    const file = path.join(outDir, `${prefix}-${name}.png`)
    await chrome.resetPointer()
    await chrome.screenshot(file)
    captures.push({ name, route, file })
  }
  return captures
}
