// simcard-flow.ts — drive the 流量卡 renewal page in weila-work-web through
// ego-browser and assert what a user sees. The shell wrapper pipes a JS bootstrap
// that sets globalThis.CFG and imports this module; see simcard-flow.sh for usage
// and evidence locations.
//
// mock mode talks to a dev server started with WEILA_SIMCARD_MOCK=1. Only the
// simcard routes are mocked there. Login and every other request hit the real
// backend. real mode talks to a plain dev server and reads the real corp without
// writing anything.

import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import type { CapturedRequest, EgoPage, EgoTask } from '../lib/ego-driver.ts'
import * as driver from '../lib/ego-driver.ts'

interface FlowConfig {
  mode: 'mock' | 'real'
  base: string
  outDir: string
  account: string
  password: string
}

type Requests = Map<string, CapturedRequest>

interface EgoDownload {
  saveAs(path: string): Promise<void>
  suggestedFilename(): string
}

type DownloadPage = EgoPage & {
  waitForEvent(event: 'download', options?: { timeout?: number }): Promise<EgoDownload>
}

interface ExportResult {
  fileName: string
  path: string
  newAssets: string[]
}

declare const CFG: FlowConfig
declare const taskSpace: (name: string) => EgoTask

const PATH = {
  simcardList: 'corp/simcard/get-simcard-list',
  renewOrderList: 'corp/simcard/get-renew-order-list',
  allRenewOrders: 'corp/simcard/get-all-renew-order',
  renewOrder: 'corp/simcard/get-renew-order',
  searchSimcard: 'corp/simcard/search-simcard',
  createRenew: 'corp/simcard/create-renew-order',
  createNative: 'pay/create-wechat-native-order',
}

const TRACKED = Object.values(PATH)

const lines: string[] = []
const note = (line: string): void => {
  lines.push(line)
  console.log(line)
}
const failures = (): number => lines.filter(line => line.startsWith('FAIL')).length
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

async function check(name: string, ok: boolean, detail = ''): Promise<void> {
  note(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || !detail ? '' : ` (${detail})`}`)
}

const bodyText = (page: EgoPage): Promise<string> =>
  page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))

const rows = (page: EgoPage): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('.ui-tab-pane[data-selected] .data-table tbody tr')]
      .map(row => (row.innerText || '').replace(/\s+/g, ' ').trim())
      .filter(text => text !== ''),
  )

const modalText = (page: EgoPage): Promise<string> =>
  page.evaluate(() => {
    const modal = document.querySelector('.ui-modal')
    return modal ? (modal as HTMLElement).innerText.replace(/\s+/g, ' ').trim() : ''
  })

const qrReady = (): boolean => {
  const img = document.querySelector('.ui-modal img')
  return img instanceof HTMLImageElement && img.src.startsWith('data:image') && img.naturalWidth > 0
}

const modalGone = (): boolean => !document.querySelector('.ui-modal')

const overflow = (): number => document.documentElement.scrollWidth - window.innerWidth

const tileTexts = (page: EgoPage): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .map(button => (button.innerText || '').replace(/\s+/g, ' ').trim())
      .filter(text => /^(待续费|本月到期|已过期)\s\d+$/.test(text)),
  )

const buttonWith = (text: string): string =>
  `xpath=(//button[contains(normalize-space(.), "${text}")])[1]`

const tileButton = (text: string): string =>
  `xpath=(//button[contains(normalize-space(.), "${text}") and not(contains(., "卡片"))])[1]`

const pageButton = (target: number): string =>
  `xpath=(//*[@role="tabpanel" and not(@hidden)]//button[contains(@class,"data-table-page") and @data-page="${target}"])[1]`

const pagerPages = (page: EgoPage): Promise<number> =>
  page.evaluate(() => document.querySelectorAll('.ui-tab-pane[data-selected] .data-table-page').length)

const renewButton = (iccid: string): string =>
  `xpath=(//*[@role="tabpanel" and not(@hidden)]//tr[contains(., "${iccid}")]//button[contains(normalize-space(.), "续费")])[1]`

const closeButton = 'xpath=(//*[contains(@class,"ui-modal")]//button[normalize-space(.)="关闭"])[1]'

const promptConfirm = 'xpath=(//*[contains(@class,"ui-modal")]//button[normalize-space(.)="导出全部"])[1]'
const promptCancel = 'xpath=(//*[contains(@class,"ui-modal")]//button[normalize-space(.)="取消"])[1]'
const englishPromptCancel = 'xpath=(//*[contains(@class,"ui-modal")]//button[normalize-space(.)="cancel"])[1]'

const searchInput = '.ui-tab-pane[data-selected] .table-toolbar-search input'

const pathOf = (url: string): string => {
  const index = url.indexOf('/v2/')
  const rest = index < 0 ? url : url.slice(index + 4)
  return rest.split('?')[0] ?? ''
}

const queryOf = (url: string): URLSearchParams => new URL(url).searchParams

const latestRequest = (requests: Requests, path: string): CapturedRequest | undefined =>
  [...requests.values()].reverse().find(request => pathOf(request.url) === path)

const countPath = (requests: Requests, path: string): number =>
  [...requests.values()].filter(request => pathOf(request.url) === path).length

const countQuery = (requests: Requests, path: string, key: string, value: string): number =>
  [...requests.values()].filter(request => pathOf(request.url) === path && queryOf(request.url).get(key) === value).length

const requestLines = (requests: Requests): string[] =>
  [...requests.values()]
    .filter(request => TRACKED.includes(pathOf(request.url)))
    .map(request => `[${new Date(request.ts).toISOString()}] ${request.method} ${driver.scrubUrl(request.url)} ${request.status ?? '…'}`)

async function postData(page: EgoPage, requests: Requests, path: string): Promise<string> {
  const hit = latestRequest(requests, path)
  if (!hit)
    return ''
  try {
    const data = await page.cdp<{ postData?: string }>('Network.getRequestPostData', { requestId: hit.id })
    return data.postData ?? ''
  }
  catch {
    return ''
  }
}

async function shot(page: EgoPage, name: string): Promise<void> {
  await page.screenshot({ path: join(CFG.outDir, name) })
}

async function waitPump(pump: Pump['pump'], rounds: number): Promise<void> {
  await pump(rounds, 250)
}

type Pump = ReturnType<typeof driver.makePump>

async function untilModal(page: EgoPage, pump: Pump['pump'], predicate: (text: string) => boolean, timeoutMs: number): Promise<string> {
  const start = Date.now()
  let text = ''
  while (Date.now() - start < timeoutMs) {
    await pump(1, 250)
    text = await modalText(page)
    if (predicate(text))
      return text
  }
  return text
}

async function waitForPrompt(page: EgoPage, title: string): Promise<void> {
  await page.waitForFunction((want) => {
    const modal = document.querySelector('.ui-modal')
    return Boolean(modal && (modal as HTMLElement).innerText.includes(want))
  }, title, { timeout: 10000 })
}

async function waitForQr(page: EgoPage): Promise<void> {
  await page.waitForFunction(qrReady, undefined, { timeout: 15000 })
}

async function closeModal(page: EgoPage): Promise<void> {
  await page.click(closeButton, { label: 'close the renewal dialog' })
  await page.waitForFunction(modalGone, undefined, { timeout: 10000 })
}

async function renewedIccid(page: EgoPage, pump: Pump['pump'], requests: Requests): Promise<string> {
  await waitPump(pump, 4)
  const body = JSON.parse(await postData(page, requests, PATH.createRenew) || '{}') as { iccid?: string }
  return body.iccid ?? ''
}

async function gotoCardPage(page: EgoPage, pump: Pump['pump'], iccid: string): Promise<boolean> {
  const pageCount = await pagerPages(page)
  for (let index = 1; index <= pageCount; index += 1) {
    await page.click(pageButton(index), { label: `open cards page ${index}` })
    await waitPump(pump, 4)
    if ((await rows(page)).some(row => row.includes(iccid)))
      return true
  }
  return false
}

async function clickRenew(page: EgoPage, pump: Pump['pump'], iccid: string, label: string): Promise<void> {
  if (!(await rows(page)).some(row => row.includes(iccid)) && !(await gotoCardPage(page, pump, iccid)))
    throw new Error(`card ${iccid} is not on any cards page`)
  await page.click(renewButton(iccid), { label })
}

async function showsTiles(page: EgoPage, expected: string[]): Promise<void> {
  const texts = await tileTexts(page)
  await check(
    'the three count tiles show the right numbers',
    expected.every(want => texts.includes(want)),
    `want ${expected.join(' | ')} got ${texts.join(' | ')}`,
  )
}

async function tileNumbers(page: EgoPage): Promise<{ all: number, month: number, expired: number }> {
  const texts = await tileTexts(page)
  const read = (label: string): number => {
    const hit = texts.find(text => text.startsWith(label))
    return hit ? Number(hit.replace(label, '').trim()) : -1
  }
  return { all: read('待续费'), month: read('本月到期'), expired: read('已过期') }
}

const refreshButton = (pane: number): string =>
  `xpath=(//button[contains(normalize-space(.), "刷新")])[${pane}]`

async function waitNoSuccessToast(page: EgoPage): Promise<void> {
  await page.waitForFunction(() => !document.querySelector('.ui-toast.ui-toast-success'), undefined, { timeout: 6000 })
}

async function refreshShowsToast(page: EgoPage, pump: Pump['pump'], requests: Requests, pane: number, path: string, name: string): Promise<void> {
  await waitNoSuccessToast(page)
  const before = countPath(requests, path)
  await page.click(refreshButton(pane), { label: name })
  await waitPump(pump, 8)
  const toasts = await page.evaluate(() => document.querySelectorAll('.ui-toast.ui-toast-success').length)
  await check(
    `${name} shows a success toast`,
    toasts >= 1 && countPath(requests, path) > before,
    `toasts=${toasts} requests ${before} -> ${countPath(requests, path)}`,
  )
}

async function failedRefreshStaysQuiet(page: EgoPage, pump: Pump['pump'], mocks: driver.DecideMock[]): Promise<void> {
  await waitNoSuccessToast(page)
  const failure = Buffer.from('{"errcode":500,"errmsg":"mock refresh failure"}', 'utf8').toString('base64')
  mocks.push(url => (url.includes(PATH.simcardList) ? { status: 500, bodyB64: failure } : null))
  await page.cdp('Fetch.enable', { patterns: [{ urlPattern: '*corp/simcard/get-simcard-list*', requestStage: 'Request' }] })
  await page.click(refreshButton(1), { label: 'refresh while the backend fails' })
  await waitPump(pump, 8)
  await page.cdp('Fetch.disable', {})
  mocks.pop()
  const toasts = await page.evaluate(() => ({
    success: document.querySelectorAll('.ui-toast.ui-toast-success').length,
    error: document.querySelectorAll('.ui-toast.ui-toast-error').length,
  }))
  await check(
    'a failed refresh shows no success toast',
    toasts.success === 0 && toasts.error >= 1,
    `success=${toasts.success} error=${toasts.error}`,
  )
  await page.waitForFunction(() => !document.querySelector('.ui-toast.ui-toast-error'), undefined, { timeout: 8000 })
}

const scriptUrls = (requests: Requests): Set<string> =>
  new Set(
    [...requests.values()]
      .map(request => request.url)
      .filter(url => /\.js(\?|$)/.test(url) || url.includes('/deps/')),
  )

const exportButton = (pane: number, text: string): string =>
  `xpath=(//button[normalize-space(.)="${text}"])[${pane}]`

function xlsxPart(path: string, part: string): string {
  return execFileSync('unzip', ['-p', path, part], { encoding: 'utf8' })
}

function xlsxRows(path: string): number {
  return (xlsxPart(path, 'xl/worksheets/sheet1.xml').match(/<row\b/g) ?? []).length
}

function sharedStrings(result: ExportResult): string {
  return xlsxPart(result.path, 'xl/sharedStrings.xml')
}

async function saveDownload(page: EgoPage, pump: Pump['pump'], requests: Requests, action: () => Promise<void>): Promise<ExportResult> {
  await waitPump(pump, 2)
  const before = scriptUrls(requests)
  const pending = (page as DownloadPage).waitForEvent('download', { timeout: 30000 })
  await action()
  const download = await pending
  const fileName = download.suggestedFilename()
  const path = join(CFG.outDir, fileName)
  await download.saveAs(path)
  await waitPump(pump, 8)
  return { fileName, path, newAssets: [...scriptUrls(requests)].filter(url => !before.has(url)) }
}

async function exportFromTab(page: EgoPage, pump: Pump['pump'], requests: Requests, pane: number, text: string, name: string): Promise<ExportResult> {
  return saveDownload(page, pump, requests, () => page.click(exportButton(pane, text), { label: name }))
}

async function exportAllFromTab(page: EgoPage, pump: Pump['pump'], requests: Requests, pane: number, name: string): Promise<ExportResult> {
  return saveDownload(page, pump, requests, async () => {
    await page.click(exportButton(pane, '导出'), { label: name })
    await waitForPrompt(page, '导出全部')
    await page.click(promptConfirm, { label: 'confirm exporting everything' })
  })
}

async function exportFromMobile(page: EgoPage, pump: Pump['pump'], requests: Requests, text: string): Promise<ExportResult> {
  return saveDownload(page, pump, requests, async () => {
    const point = await page.evaluate((label) => {
      const pane = document.querySelector('.ui-tab-pane[data-selected]')
      const button = pane && [...pane.querySelectorAll('button')].find(node => (node.textContent || '').trim() === label)
      if (!button)
        return undefined
      button.scrollIntoView({ block: 'center' })
      const rect = button.getBoundingClientRect()
      return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) }
    }, text)
    if (!point)
      throw new Error(`no ${text} button on the mobile toolbar`)
    for (const type of ['mousePressed', 'mouseReleased'])
      await page.cdp('Input.dispatchMouseEvent', { type, x: point.x, y: point.y, button: 'left', clickCount: 1 })
  })
}

function checkSharedStrings(name: string, result: ExportResult, wanted: string[]): Promise<void> {
  const shared = sharedStrings(result)
  return check(name, wanted.every(want => shared.includes(want)), `missing ${wanted.filter(want => !shared.includes(want)).join(' | ')}`)
}

const selectedCount = (page: EgoPage): Promise<number> =>
  page.evaluate(() => {
    const pane = document.querySelector('.ui-tab-pane[data-selected]')
    const match = /已选\s*(\d+)\s*行/.exec(pane ? (pane as HTMLElement).innerText : '')
    return match ? Number(match[1]) : -1
  })

const exportDisabled = (page: EgoPage, pane: number): Promise<boolean> =>
  page.evaluate((index) => {
    const button = [...document.querySelectorAll('button')]
      .filter(node => (node.textContent || '').trim() === '导出')[index - 1]
    return button ? button.disabled : false
  }, pane)

const activeButton = (text: string): string =>
  `xpath=(//*[@role="tabpanel" and not(@hidden)]//button[contains(normalize-space(.), "${text}")])[1]`

const selectHeadCheckbox = 'xpath=(//*[@role="tabpanel" and not(@hidden)]//*[contains(@class,"data-table-select-head")]//*[contains(@class,"ui-checkbox")])[1]'

async function clickRowCheckbox(page: EgoPage, rowText: string): Promise<void> {
  await page.click(
    `xpath=(//*[@role="tabpanel" and not(@hidden)]//tr[contains(., "${rowText}")]//*[@role="checkbox"])[1]`,
    { label: `select the row with ${rowText}` },
  )
}

async function clickRowCheckboxAt(page: EgoPage, index: number): Promise<void> {
  await page.click(
    `xpath=(//*[@role="tabpanel" and not(@hidden)]//tbody/tr//*[@role="checkbox"])[${index}]`,
    { label: `select row ${index}` },
  )
}

const buttonInPane = (page: EgoPage, text: string): Promise<boolean> =>
  page.evaluate((label) => {
    const pane = document.querySelector('.ui-tab-pane[data-selected]')
    return pane
      ? [...pane.querySelectorAll('button')].some(node => (node.textContent || '').trim() === label)
      : false
  }, text)

const selectAllHasIcon = (page: EgoPage): Promise<boolean> =>
  page.evaluate(() => {
    const pane = document.querySelector('.ui-tab-pane[data-selected]')
    const button = pane
      ? [...pane.querySelectorAll('button')].find(node => (node.textContent || '').trim().includes('全选'))
      : undefined
    return Boolean(button && button.querySelector('i'))
  })

async function searchCards(page: EgoPage, pump: Pump['pump'], text: string): Promise<void> {
  await driver.setInputValue(page, searchInput, text)
  await waitPump(pump, 8)
}

async function clickMobileCheckbox(page: EgoPage, mode: 'card' | 'page-select', value?: string): Promise<void> {
  const point = await page.evaluate(({ mode, value }) => {
    const pane = document.querySelector('.ui-tab-pane[data-selected]')
    if (!pane)
      return undefined
    const target = mode === 'page-select'
      ? pane.querySelector('.data-table-select-page [role="checkbox"]')
      : [...pane.querySelectorAll('.data-table-card')]
          .find(node => (node.textContent || '').includes(String(value)))
          ?.querySelector('[role="checkbox"]')
    if (!target)
      return undefined
    target.scrollIntoView({ block: 'center' })
    const rect = target.getBoundingClientRect()
    return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) }
  }, { mode, value: String(value ?? '') })
  if (!point)
    throw new Error(`no ${mode} checkbox for ${value ?? ''}`)
  for (const type of ['mousePressed', 'mouseReleased'])
    await page.cdp('Input.dispatchMouseEvent', { type, x: point.x, y: point.y, button: 'left', clickCount: 1 })
}

async function clickMobileCardButton(page: EgoPage, iccid: string): Promise<void> {
  await page.evaluate((value) => {
    const card = [...document.querySelectorAll('.ui-tab-pane[data-selected] .data-table-card')]
      .find(node => (node.textContent || '').includes(value))
    card?.querySelector('.data-table-card-actions button')?.scrollIntoView({ block: 'center' })
  }, iccid)
  const point = await page.evaluate((value) => {
    const card = [...document.querySelectorAll('.ui-tab-pane[data-selected] .data-table-card')]
      .find(node => (node.textContent || '').includes(value))
    const rect = card?.querySelector('.data-table-card-actions button')?.getBoundingClientRect()
    return rect ? { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) } : undefined
  }, iccid)
  if (!point)
    throw new Error(`no renewal button for ${iccid}`)
  for (const type of ['mousePressed', 'mouseReleased'])
    await page.cdp('Input.dispatchMouseEvent', { type, x: point.x, y: point.y, button: 'left', clickCount: 1 })
}

async function checkStillPolling(requests: Requests, pump: Pump['pump'], name: string): Promise<void> {
  await waitPump(pump, 4)
  const before = countPath(requests, PATH.renewOrder)
  await waitPump(pump, 24)
  const after = countPath(requests, PATH.renewOrder)
  await check(name, before === after, `single-order requests ${before} -> ${after} in 6s`)
}

async function runMock(page: EgoPage, pump: Pump['pump'], requests: Requests, mocks: driver.DecideMock[]): Promise<void> {
  await page.goto(`${CFG.base}/#/workbench/simcard`, { timeout: 30000 })
  await page.evaluate(() => fetch('/__simcard-mock/reset', { method: 'POST', body: '{}' }).then(response => response.json()))
  await page.reload({ timeout: 30000 })
  await waitPump(pump, 24)
  await shot(page, 'cards.png')

  const cardRows = await rows(page)
  await check('the cards table asks for the first page of ten', cardRows.length === 10, `rows=${cardRows.length}`)
  const firstList = [...requests.values()].find(request => pathOf(request.url) === PATH.simcardList && queryOf(request.url).get('size') === '10')
  await check(
    'the cards list request carries page and size',
    Boolean(firstList) && queryOf(firstList?.url ?? '').get('page') === '0' && queryOf(firstList?.url ?? '').get('size') === '10',
    firstList ? driver.scrubUrl(firstList.url) : 'no list request',
  )
  await check('the three tile counts come from size-one requests', countQuery(requests, PATH.simcardList, 'size', '1') >= 3, `size-one requests ${countQuery(requests, PATH.simcardList, 'size', '1')}`)
  await check('cards sort by expiry on the server, the expired one first', cardRows[0]?.includes('898611252000800001') === true, cardRows[0])
  await check('the expired card carries the 已过期 tag', cardRows[0]?.includes('已过期') === true, cardRows[0])
  await check('the window tag is gone because the server owns the window', !cardRows.some(row => row.includes('即将到期')), cardRows.join(' | '))
  await showsTiles(page, ['待续费 26', '本月到期 2', '已过期 1'])
  await check('twenty-six cards make three pages', (await pagerPages(page)) === 3, `pages=${await pagerPages(page)}`)
  await page.click(pageButton(3), { label: 'open the last cards page' })
  await waitPump(pump, 4)
  const lastCardRows = await rows(page)
  await check('the last cards page holds the remaining six', lastCardRows.length === 6, `rows=${lastCardRows.length}`)
  await check('the invalid date sorts last', (lastCardRows[5] ?? '').includes('2027-13-40'), lastCardRows[5])
  await page.click(pageButton(1), { label: 'back to the first cards page' })
  await waitPump(pump, 4)

  await refreshShowsToast(page, pump, requests, 1, PATH.simcardList, 'the cards refresh button')
  await failedRefreshStaysQuiet(page, pump, mocks)

  const loadedBefore = [...scriptUrls(requests)].filter(url => /write-excel|fflate/i.test(url))
  await check('the export code is not part of the page load', loadedBefore.length === 0, loadedBefore.join(' | '))
  await check('export is enabled with nothing selected', !(await exportDisabled(page, 1)))
  await check('the selected count starts at zero', (await selectedCount(page)) === 0, `count=${await selectedCount(page)}`)

  await page.click(exportButton(1, '导出'), { label: 'export with nothing selected' })
  await waitForPrompt(page, '导出全部')
  const promptText = await modalText(page)
  await check('exporting with no selection asks to export everything', promptText.includes('全部 26 行'), promptText)
  await shot(page, 'export-all-prompt.png')
  await page.click(promptCancel, { label: 'cancel the export-all prompt' })
  await page.waitForFunction(modalGone, undefined, { timeout: 10000 })
  await check('cancelling the prompt keeps the selection empty', (await selectedCount(page)) === 0, `count=${await selectedCount(page)}`)

  const allRowsExport = await exportAllFromTab(page, pump, requests, 1, 'export everything from the prompt')
  await check('confirming the prompt exports every filtered row', xlsxRows(allRowsExport.path) === 27, `rows=${xlsxRows(allRowsExport.path)}`)
  await checkSharedStrings('the export-all file carries the six headers', allRowsExport, ['ICCID', '到期日', '设备型号', 'IMEI', '微喇号', '昵称'])
  const bulk = latestRequest(requests, PATH.simcardList)
  await check('export-all loads every row through one bulk page', Boolean(bulk) && queryOf(bulk?.url ?? '').get('size') === '100', bulk ? driver.scrubUrl(bulk.url) : 'no bulk request')

  await clickRowCheckbox(page, '898611252000800001')
  await waitPump(pump, 2)
  await check('checking one row enables export', !(await exportDisabled(page, 1)))
  await check('the selected count follows the row checkbox', (await selectedCount(page)) === 1, `count=${await selectedCount(page)}`)
  const listBeforeRowExport = countPath(requests, PATH.simcardList)
  const oneRowExport = await exportFromTab(page, pump, requests, 1, '导出', 'export the selected row')
  await check('the selected-row export keeps the dated name', /^流量卡-\d{4}-\d{2}-\d{2}\.xlsx$/.test(oneRowExport.fileName), oneRowExport.fileName)
  await check('the selected-row export writes one data row', xlsxRows(oneRowExport.path) === 2, `rows=${xlsxRows(oneRowExport.path)}`)
  await checkSharedStrings('the selected-row export holds the checked card', oneRowExport, ['898611252000800001', '张三', 'CF03'])
  await check('the selected-row export leaves the other cards out', !sharedStrings(oneRowExport).includes('898611252000800002'))
  await check('a selected export needs no list request', countPath(requests, PATH.simcardList) === listBeforeRowExport, `list requests ${listBeforeRowExport} -> ${countPath(requests, PATH.simcardList)}`)

  await page.click(selectHeadCheckbox, { label: 'select the whole first page' })
  await waitPump(pump, 2)
  await check('the page checkbox selects every row on the page', (await selectedCount(page)) === 10, `count=${await selectedCount(page)}`)
  const pageExport = await exportFromTab(page, pump, requests, 1, '导出', 'export the selected page')
  await check('the page export writes the whole page', xlsxRows(pageExport.path) === 11, `rows=${xlsxRows(pageExport.path)}`)
  await checkSharedStrings('the page export carries the six headers', pageExport, ['ICCID', '到期日', '设备型号', 'IMEI', '微喇号', '昵称'])
  await checkSharedStrings('the page export keeps ICCIDs and nicknames as text', pageExport, ['898611252000800001', '898611252000800009', '张三', '测试09', 'CF03', '300000010201'])
  await page.click(selectHeadCheckbox, { label: 'clear the page selection' })
  await waitPump(pump, 2)
  await check('clicking the page checkbox again clears it', (await selectedCount(page)) === 0, `count=${await selectedCount(page)}`)

  await page.click(selectHeadCheckbox, { label: 'select the first cards page' })
  await waitPump(pump, 2)
  await page.click(pageButton(2), { label: 'open the second cards page' })
  await waitPump(pump, 4)
  await check('the second cards page keeps the first page selected', (await selectedCount(page)) === 10, `count=${await selectedCount(page)}`)
  await page.click(selectHeadCheckbox, { label: 'select the second cards page' })
  await waitPump(pump, 2)
  await check('card page selection adds up across server pages', (await selectedCount(page)) === 20, `count=${await selectedCount(page)}`)
  const twoPageExport = await exportFromTab(page, pump, requests, 1, '导出', 'export two card pages')
  await check('the two-page card export writes twenty rows', xlsxRows(twoPageExport.path) === 21, `rows=${xlsxRows(twoPageExport.path)}`)
  await page.click(selectHeadCheckbox, { label: 'clear the second cards page' })
  await waitPump(pump, 2)
  await page.click(pageButton(1), { label: 'back to the first cards page' })
  await waitPump(pump, 4)
  await page.click(selectHeadCheckbox, { label: 'clear the first cards page' })
  await waitPump(pump, 2)
  await check('unchecking both card pages empties the selection', (await selectedCount(page)) === 0, `count=${await selectedCount(page)}`)

  const bulkBefore = countQuery(requests, PATH.simcardList, 'size', '100')
  await page.click(activeButton('全选'), { label: 'select every filtered row' })
  await waitPump(pump, 8)
  await check('select all selects every row across pages', (await selectedCount(page)) === 26, `count=${await selectedCount(page)}`)
  await check('select all loads the rows through the bulk page', countQuery(requests, PATH.simcardList, 'size', '100') === bulkBefore + 1, `bulk requests ${bulkBefore} -> ${countQuery(requests, PATH.simcardList, 'size', '100')}`)
  await check('select all flips to the clear label', await buttonInPane(page, '取消全选'))
  await check('the select-all button carries an icon', await selectAllHasIcon(page))
  await page.click(activeButton('取消全选'), { label: 'clear the selection' })
  await waitPump(pump, 2)
  await check('clear selection empties the selection', (await selectedCount(page)) === 0, `count=${await selectedCount(page)}`)

  await page.click(tileButton('本月到期'), { label: 'show cards expiring this month' })
  await waitPump(pump, 6)
  const monthRows = await rows(page)
  await check('the month tile filters on the server', monthRows.length === 2 && monthRows.every(row => row.includes('898611252000800002') || row.includes('898611252000800003')), monthRows.join(' | '))
  const monthBody = JSON.parse(await postData(page, requests, PATH.simcardList) || '{}') as { type?: number }
  await check('the month tile sends type 1', monthBody.type === 1, JSON.stringify(monthBody))
  await showsTiles(page, ['待续费 26', '本月到期 2', '已过期 1'])
  await page.click(activeButton('全选'), { label: 'select the month cards' })
  await waitPump(pump, 6)
  const monthExport = await exportFromTab(page, pump, requests, 1, '导出', 'export the month selection')
  await check('a filtered export names the tile', /^流量卡-本月到期-\d{4}-\d{2}-\d{2}\.xlsx$/.test(monthExport.fileName), monthExport.fileName)
  await check('the month export writes both rows', xlsxRows(monthExport.path) === 3, `rows=${xlsxRows(monthExport.path)}`)
  await page.click(activeButton('取消全选'), { label: 'clear the month selection' })
  await waitPump(pump, 2)

  await page.click(tileButton('已过期'), { label: 'show expired cards' })
  await waitPump(pump, 6)
  const expiredRows = await rows(page)
  await check('the expired tile filters on the server', expiredRows.length === 1 && (expiredRows[0] ?? '').includes('898611252000800001'), expiredRows.join(' | '))
  const expiredBody = JSON.parse(await postData(page, requests, PATH.simcardList) || '{}') as { type?: number }
  await check('the expired tile sends type 2', expiredBody.type === 2, JSON.stringify(expiredBody))

  await page.click(tileButton('待续费'), { label: 'show every card' })
  await waitPump(pump, 6)
  await check('the 待续费 tile restores the first page', (await rows(page)).length === 10, `rows=${(await rows(page)).length}`)

  await searchCards(page, pump, '898611252000800005')
  const searchRows = await rows(page)
  await check('searching an ICCID shows that card only', searchRows.length === 1 && (searchRows[0] ?? '').includes('钱七'), searchRows.join(' | '))
  await check('the search hits the search endpoint', countPath(requests, PATH.searchSimcard) >= 1)
  await clickRowCheckbox(page, '898611252000800005')
  await waitPump(pump, 2)
  const searchExport = await exportFromTab(page, pump, requests, 1, '导出', 'export the search result')
  await check('a search export names the search', /^流量卡-搜索结果-\d{4}-\d{2}-\d{2}\.xlsx$/.test(searchExport.fileName), searchExport.fileName)
  await check('the search export writes one row', xlsxRows(searchExport.path) === 2, `rows=${xlsxRows(searchExport.path)}`)
  await page.click(activeButton('取消全选'), { label: 'clear the search selection' })
  await waitPump(pump, 2)
  await searchCards(page, pump, 'zzz-nothing')
  await check('a search without matches shows the search empty state', (await bodyText(page)).includes('没有匹配的流量卡'))
  await check('export stays disabled when the search has no rows', await exportDisabled(page, 1))
  await searchCards(page, pump, '')
  await check('clearing the search returns to the first page', (await rows(page)).length === 10, `rows=${(await rows(page)).length}`)

  await page.click(buttonWith('续费订单'), { label: 'open the orders tab' })
  await waitPump(pump, 8)
  await shot(page, 'orders.png')
  const orderRows = await rows(page)
  await check('the orders tab shows the first page of ten seeded orders', orderRows.length === 10, `rows=${orderRows.length}`)
  await check('orders sort newest first', orderRows[0]?.includes('WSMMOCK20260014') === true, orderRows[0])
  const firstOrders = latestRequest(requests, PATH.renewOrderList)
  await check(
    'the orders list request carries page and size',
    Boolean(firstOrders) && queryOf(firstOrders?.url ?? '').get('page') === '0' && queryOf(firstOrders?.url ?? '').get('size') === '10',
    firstOrders ? driver.scrubUrl(firstOrders.url) : 'no orders request',
  )
  await check('payment statuses render', ['已关闭', '未支付', '已支付'].every(status => orderRows.some(row => row.includes(status))), orderRows.join(' | '))
  await check('charge statuses render', ['未充值', '已充值'].every(status => orderRows.some(row => row.includes(status))))
  await check('amounts render in yuan', orderRows.every(row => row.includes('36.00')))
  await refreshShowsToast(page, pump, requests, 2, PATH.renewOrderList, 'the orders refresh button')

  await page.cdp('Fetch.enable', { patterns: [{ urlPattern: '*corp/simcard/get-all-renew-order*', requestStage: 'Request' }] })
  await page.click(activeButton('全选'), { label: 'select every order' })
  await page.waitForTimeout(800)
  const loading = await page.evaluate(() => {
    const pane = document.querySelector('.ui-tab-pane[data-selected]')
    const button = pane && [...pane.querySelectorAll('button')].find(node => (node.textContent || '').trim().includes('全选'))
    return {
      loading: Boolean(button?.classList.contains('ui-btn-loading')),
      disabled: button?.disabled,
      spinner: Boolean(button?.querySelector('.ui-btn-spinner')),
    }
  })
  await check(
    'select-all shows a loading spinner while the request is held',
    loading.loading && loading.disabled === true && loading.spinner,
    JSON.stringify(loading),
  )
  await shot(page, 'select-all-loading.png')
  await waitPump(pump, 6)
  await page.cdp('Fetch.disable', {})
  await waitPump(pump, 6)
  await check('select-all finishes with all fourteen orders', (await selectedCount(page)) === 14, `count=${await selectedCount(page)}`)
  const settled = await page.evaluate(() => {
    const pane = document.querySelector('.ui-tab-pane[data-selected]')
    const button = pane && [...pane.querySelectorAll('button')].find(node => (node.textContent || '').trim().includes('全选'))
    return Boolean(button && !button.classList.contains('ui-btn-loading') && !button.disabled && !button.querySelector('.ui-btn-spinner'))
  })
  await check('select-all no longer loads after the request', settled)
  await page.click(activeButton('取消全选'), { label: 'clear the loading-test selection' })
  await waitPump(pump, 2)

  await page.click(selectHeadCheckbox, { label: 'select the first orders page' })
  await waitPump(pump, 2)
  await check('the orders page checkbox selects ten rows', (await selectedCount(page)) === 10, `count=${await selectedCount(page)}`)
  await page.click(pageButton(2), { label: 'open the second orders page' })
  await waitPump(pump, 4)
  await check('the second orders page shows the remaining four rows', (await rows(page)).length === 4, `rows=${(await rows(page)).length}`)
  await page.click(selectHeadCheckbox, { label: 'select the second orders page' })
  await waitPump(pump, 2)
  await check('page selection adds up across pages', (await selectedCount(page)) === 14, `count=${await selectedCount(page)}`)
  const allOrdersExport = await exportFromTab(page, pump, requests, 2, '导出', 'export the selected orders')
  await check('the cross-page export downloads a dated file', /^续费订单-\d{4}-\d{2}-\d{2}\.xlsx$/.test(allOrdersExport.fileName), allOrdersExport.fileName)
  await checkSharedStrings('the orders export carries headers and status labels', allOrdersExport, ['订单号', 'ICCID', '金额（元）', '支付状态', '充值状态', '订单描述', '下单时间', '已关闭', '未支付', '已支付', '未充值', '已充值'])
  await check('the orders export writes amounts as numbers', xlsxPart(allOrdersExport.path, 'xl/worksheets/sheet1.xml').includes('<v>36</v>'))
  await check('the cross-page export writes all fourteen orders', xlsxRows(allOrdersExport.path) === 15, `rows=${xlsxRows(allOrdersExport.path)}`)

  await page.click(activeButton('取消全选'), { label: 'clear the orders selection' })
  await waitPump(pump, 2)
  await check('clearing the orders selection empties it', (await selectedCount(page)) === 0, `count=${await selectedCount(page)}`)
  await clickRowCheckboxAt(page, 1)
  await clickRowCheckboxAt(page, 2)
  await waitPump(pump, 2)
  await check('two orders can be selected individually', (await selectedCount(page)) === 2, `count=${await selectedCount(page)}`)
  const twoOrdersExport = await exportFromTab(page, pump, requests, 2, '导出', 'export the two selected orders')
  await check('the two-order export writes two rows', xlsxRows(twoOrdersExport.path) === 3, `rows=${xlsxRows(twoOrdersExport.path)}`)
  await clickRowCheckboxAt(page, 1)
  await clickRowCheckboxAt(page, 2)
  await waitPump(pump, 2)
  await check('unchecking the two rows empties the selection', (await selectedCount(page)) === 0, `count=${await selectedCount(page)}`)

  const allOrdersBefore = countPath(requests, PATH.allRenewOrders)
  const ordersAllExport = await exportAllFromTab(page, pump, requests, 2, 'export every order from the prompt')
  await check('the orders export-all writes every order', xlsxRows(ordersAllExport.path) === 15, `rows=${xlsxRows(ordersAllExport.path)}`)
  await check('orders export-all reads the unpaginated list once', countPath(requests, PATH.allRenewOrders) === allOrdersBefore + 1, `requests ${allOrdersBefore} -> ${countPath(requests, PATH.allRenewOrders)}`)

  await check(
    'reading and exporting sends no write request',
    countPath(requests, PATH.createRenew) === 0 && countPath(requests, PATH.createNative) === 0,
  )

  await page.click(buttonWith('待续费卡片'), { label: 'back to the cards tab' })
  await waitPump(pump, 4)

  const createBefore = countPath(requests, PATH.createRenew)
  const payBefore = countPath(requests, PATH.createNative)
  const cardsBefore = countPath(requests, PATH.simcardList)
  const singleBefore = countPath(requests, PATH.renewOrder)
  const orderListBefore = countPath(requests, PATH.renewOrderList)
  await clickRenew(page, pump, '898611252000800003', 'renew the card that gets paid')
  await waitForQr(page)
  const qrText = await modalText(page)
  await shot(page, 'renew-qr.png')
  await check(
    'the dialog shows product, amount and order number',
    ['流量卡续费一年', '36.00 元', 'WSMMOCK'].every(want => qrText.includes(want)),
    qrText,
  )
  await check('the renewal order belongs to the card that was clicked', (await renewedIccid(page, pump, requests)) === '898611252000800003', await renewedIccid(page, pump, requests))
  await check(
    'renewal sends one create and one native order request',
    countPath(requests, PATH.createRenew) === createBefore + 1 && countPath(requests, PATH.createNative) === payBefore + 1,
  )
  const createBody = JSON.parse(await postData(page, requests, PATH.createRenew) || '{}') as Record<string, unknown>
  await check(
    'the create body carries only iccid and pkg_name',
    Object.keys(createBody).sort().join(',') === 'iccid,pkg_name' && createBody.pkg_name === 'com.voistech.weila',
    JSON.stringify(createBody),
  )
  const payBody = JSON.parse(await postData(page, requests, PATH.createNative) || '{}') as Record<string, unknown>
  await check(
    'the native order body carries app_id, order_no, product_id and lifetime',
    payBody.app_id === 'wx0c0afa2ad405930d'
      && typeof payBody.order_no === 'string'
      && payBody.order_no.startsWith('WSMMOCK')
      && payBody.product_id === 'com.voistech.weila.simcard.renew.year'
      && payBody.lifetime === 10,
    JSON.stringify(payBody),
  )

  const paidText = await untilModal(page, pump, text => text.includes('支付成功，流量卡已续费'), 20000)
  await waitPump(pump, 6)
  await check('polling turns the dialog into 支付成功', paidText.includes('支付成功，流量卡已续费'), paidText)
  await shot(page, 'renew-paid.png')
  await check('a paid renewal refetches the cards', countPath(requests, PATH.simcardList) > cardsBefore)
  const singleBody = JSON.parse(await postData(page, requests, PATH.renewOrder) || '{}') as { order_no?: string }
  await check(
    'payment polling asks for the single order',
    countPath(requests, PATH.renewOrder) >= singleBefore + 2 && typeof singleBody.order_no === 'string' && singleBody.order_no.startsWith('WSMMOCK'),
    `single-order requests ${singleBefore} -> ${countPath(requests, PATH.renewOrder)} body ${JSON.stringify(singleBody)}`,
  )
  await check(
    'payment polling no longer reloads the order list',
    countPath(requests, PATH.renewOrderList) <= orderListBefore + 1,
    `order list requests ${orderListBefore} -> ${countPath(requests, PATH.renewOrderList)}`,
  )
  await checkStillPolling(requests, pump, 'polling stops after 支付成功')
  await closeModal(page)
  await waitPump(pump, 6)
  await showsTiles(page, ['待续费 25', '本月到期 1', '已过期 1'])
  await check('the paid card leaves the need-renew list', !(await rows(page)).some(row => row.includes('898611252000800003')))

  const paysSoFar = countPath(requests, PATH.createNative)
  await clickRenew(page, pump, '898611252000800004', 'renew a card outside the renewal window')
  const windowText = await untilModal(page, pump, text => text.includes('SIM卡有效期超过半年'), 12000)
  await check('a 42012 answer shows the backend message', windowText.includes('SIM卡有效期超过半年,暂不支持续费'), windowText)
  await check('the 42012 attempt was for the card outside the window', (await renewedIccid(page, pump, requests)) === '898611252000800004', await renewedIccid(page, pump, requests))
  await check('a failed create sends no native order request', countPath(requests, PATH.createNative) === paysSoFar)
  await shot(page, 'renew-error-42012.png')
  await closeModal(page)

  await clickRenew(page, pump, '898611252000800007', 'renew a card that is not a Weila SIM')
  const simText = await untilModal(page, pump, text => text.includes('非微喇SIM卡'), 12000)
  await check('a 42011 answer shows the backend message', simText.includes('非微喇SIM卡'), simText)
  await check('the 42011 attempt was for the non-Weila card', (await renewedIccid(page, pump, requests)) === '898611252000800007', await renewedIccid(page, pump, requests))
  await check('a 42011 answer sends no native order request', countPath(requests, PATH.createNative) === paysSoFar)
  await closeModal(page)

  await clickRenew(page, pump, '898611252000800005', 'renew a card whose order closes')
  await waitForQr(page)
  await check('the closing order belongs to its card', (await renewedIccid(page, pump, requests)) === '898611252000800005', await renewedIccid(page, pump, requests))
  const closedText = await untilModal(page, pump, text => text.includes('订单已关闭'), 20000)
  await check('a closed order ends the wait', closedText.includes('订单已关闭'), closedText)
  await checkStillPolling(requests, pump, 'polling stops after the order closes')
  await shot(page, 'renew-closed.png')
  await closeModal(page)

  await clickRenew(page, pump, '898611252000800008', 'renew a card that is never paid')
  await waitForQr(page)
  await check('the abandoned order belongs to its card', (await renewedIccid(page, pump, requests)) === '898611252000800008', await renewedIccid(page, pump, requests))
  await closeModal(page)
  await checkStillPolling(requests, pump, 'closing the dialog stops polling')

  await page.click(buttonWith('续费订单'), { label: 'open the orders tab' })
  await waitPump(pump, 8)
  await page.click(pageButton(1), { label: 'back to the first orders page' })
  await waitPump(pump, 4)
  const unpaidTop = (await rows(page))[0] ?? ''
  await check('the abandoned order stays in the list as 未支付', unpaidTop.includes('898611252000800008') && unpaidTop.includes('未支付'), unpaidTop)
  await page.click(buttonWith('待续费卡片'), { label: 'back to the cards tab' })
  await waitPump(pump, 4)

  await clickRenew(page, pump, '898611252000800006', 'renew a card whose charge arrives late')
  await waitForQr(page)
  await check('the late-charge order belongs to its card', (await renewedIccid(page, pump, requests)) === '898611252000800006', await renewedIccid(page, pump, requests))
  const pendingText = await untilModal(page, pump, text => text.includes('支付成功，充值处理中'), 20000)
  await check('a paid but uncharged order shows 充值处理中', pendingText.includes('支付成功，充值处理中'), pendingText)
  await shot(page, 'renew-charge-pending.png')
  const chargedText = await untilModal(page, pump, text => text.includes('支付成功，流量卡已续费'), 20000)
  await check('the late charge completes the renewal', chargedText.includes('支付成功，流量卡已续费'), chargedText)
  await closeModal(page)
  await waitPump(pump, 6)
  await showsTiles(page, ['待续费 24', '本月到期 1', '已过期 1'])
  await check('two paid cards left the list', !(await rows(page)).some(row => row.includes('898611252000800006')))

  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true })
  await page.goto(`${CFG.base}/#/workbench/simcard`, { timeout: 30000 })
  await waitPump(pump, 24)
  await check('mobile cards view has no horizontal overflow', (await page.evaluate(overflow)) <= 0)
  const mobileCards = await page.evaluate(() => document.querySelectorAll('.ui-tab-pane[data-selected] .data-table-card').length)
  await check('mobile renders one card per row', mobileCards === 10, `cards=${mobileCards}`)
  await shot(page, 'mobile-cards.png')
  await clickMobileCardButton(page, '898611252000800002')
  await waitForQr(page)
  await check('the mobile renewal belongs to the card that was tapped', (await renewedIccid(page, pump, requests)) === '898611252000800002', await renewedIccid(page, pump, requests))
  const fits = await page.evaluate(() => {
    const modal = document.querySelector('.ui-modal')
    if (!modal)
      return false
    const rect = modal.getBoundingClientRect()
    return rect.width <= window.innerWidth && rect.left >= 0 && rect.right <= window.innerWidth
  })
  await check('the mobile dialog fits the viewport', fits)
  await shot(page, 'mobile-renew.png')
  await closeModal(page)
  await waitPump(pump, 4)

  await check('the mobile selection starts empty', (await selectedCount(page)) === 0, `count=${await selectedCount(page)}`)
  await clickMobileCheckbox(page, 'card', '898611252000800001')
  await waitPump(pump, 2)
  await check('tapping a card checkbox selects that card', (await selectedCount(page)) === 1, `count=${await selectedCount(page)}`)
  await check('tapping a card checkbox opens no renewal dialog', await page.evaluate(() => !document.querySelector('.ui-modal')))
  const mobileOneExport = await exportFromMobile(page, pump, requests, '导出')
  await check('the mobile selected-row export keeps the dated name', /^流量卡-\d{4}-\d{2}-\d{2}\.xlsx$/.test(mobileOneExport.fileName), mobileOneExport.fileName)
  await check('the mobile selected-row export writes one row', xlsxRows(mobileOneExport.path) === 2, `rows=${xlsxRows(mobileOneExport.path)}`)

  await clickMobileCheckbox(page, 'page-select')
  await waitPump(pump, 2)
  await check('the mobile page checkbox selects the whole page', (await selectedCount(page)) === 10, `count=${await selectedCount(page)}`)
  const mobilePageExport = await exportFromMobile(page, pump, requests, '导出')
  await check('the mobile page export writes the whole page', xlsxRows(mobilePageExport.path) === 11, `rows=${xlsxRows(mobilePageExport.path)}`)
  await clickMobileCheckbox(page, 'page-select')
  await waitPump(pump, 2)
  await check('the mobile page checkbox clears the page', (await selectedCount(page)) === 0, `count=${await selectedCount(page)}`)
  await page.click(buttonWith('续费订单'), { label: 'open the orders tab on mobile' })
  await waitPump(pump, 8)
  await check('mobile orders view has no horizontal overflow', (await page.evaluate(overflow)) <= 0)
  await shot(page, 'mobile-orders.png')
  await page.cdp('Emulation.clearDeviceMetricsOverride', {})
  await runGuard(page, pump, requests, mocks)
  await runEnglishRenewal(page, pump, requests)
  await runTableRegression(page, pump)
}

async function runGuard(page: EgoPage, pump: Pump['pump'], requests: Requests, mocks: driver.DecideMock[]): Promise<void> {
  const hit = [...requests.values()].reverse().find(request => request.url.includes('corp/user/get-selfinfo'))
  if (!hit) {
    await check('the self-info request was captured for the owner guard check', false)
    return
  }
  const body = await page.cdp<{ body: string, base64Encoded: boolean }>('Network.getResponseBody', { requestId: hit.id })
  const payload = JSON.parse(body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body) as {
    data: Record<string, unknown>
  }
  payload.data.type = 1
  const fixture = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64')
  mocks.push(url => (url.includes('corp/user/get-selfinfo') ? { bodyB64: fixture } : null))
  await page.cdp('Fetch.enable', { patterns: [{ urlPattern: '*corp/user/get-selfinfo*', requestStage: 'Request' }] })
  const cardsBefore = countPath(requests, PATH.simcardList)
  await page.reload({ timeout: 30000 })
  await waitPump(pump, 24)
  await page.cdp('Fetch.disable', {})
  mocks.pop()
  const text = await bodyText(page)
  await check('a non-owner sees the 403 result', text.includes('仅企业主可以管理流量卡'), text.slice(0, 160))
  const sidebar = await sidebarState(page)
  await check('the sidebar hides 流量卡 from a non-owner', sidebar === 'missing', sidebar)
  await check(
    'a non-owner sends no card request',
    countPath(requests, PATH.simcardList) === cardsBefore,
    `${cardsBefore} -> ${countPath(requests, PATH.simcardList)}`,
  )
  await shot(page, 'guard-403.png')
  await page.reload({ timeout: 30000 })
  await waitPump(pump, 16)
}

async function switchLocale(page: EgoPage, pump: Pump['pump'], locale: string): Promise<void> {
  await page.evaluate((value) => {
    localStorage.setItem('locale-name', value)
  }, locale)
  await page.reload({ timeout: 30000 })
  await waitPump(pump, 24)
}

async function runEnglishRenewal(page: EgoPage, pump: Pump['pump'], requests: Requests): Promise<void> {
  await switchLocale(page, pump, 'en')
  const cardsText = await bodyText(page)
  await check(
    'the English locale renders tabs, tiles and columns',
    ['SIM Cards', 'Cards to Renew', 'Renewal Orders', 'To Renew', 'Due This Month', 'Expired', 'Expiry Date'].every(want => cardsText.includes(want)),
    cardsText.slice(0, 240),
  )
  await shot(page, 'en-cards.png')
  await page.click(buttonWith('Renewal Orders'), { label: 'open the orders tab in English' })
  await waitPump(pump, 6)
  const ordersText = await bodyText(page)
  await check(
    'the English orders tab renders its columns and statuses',
    ['Order No.', 'Amount (CNY)', 'Payment Status', 'Recharge Status', 'Unpaid', 'Paid'].every(want => ordersText.includes(want)),
    ordersText.slice(0, 240),
  )
  await page.click(buttonWith('Cards to Renew'), { label: 'back to the cards tab in English' })
  await waitPump(pump, 4)
  await page.click(exportButton(1, 'Export'), { label: 'export with nothing selected in English' })
  await waitForPrompt(page, 'Export all')
  const englishPrompt = await modalText(page)
  await check('the English prompt asks to export everything', englishPrompt.includes('Export all') && englishPrompt.includes('rows?'), englishPrompt)
  await page.click(englishPromptCancel, { label: 'cancel the English prompt' })
  await page.waitForFunction(modalGone, undefined, { timeout: 10000 })
  await page.click(activeButton('Select all'), { label: 'select every card in English' })
  await waitPump(pump, 8)
  const englishExport = await exportFromTab(page, pump, requests, 1, 'Export', 'export the selected cards in English')
  await check('the English cards export names the file in English', /^SIM Cards-\d{4}-\d{2}-\d{2}\.xlsx$/.test(englishExport.fileName), englishExport.fileName)
  await checkSharedStrings('the English export carries English headers', englishExport, ['ICCID', 'Expiry Date', 'Device Model', 'Weila ID'])
  await check('the English export writes every selected card', xlsxRows(englishExport.path) >= 2, `rows=${xlsxRows(englishExport.path)}`)
  await page.click(activeButton('Clear selection'), { label: 'clear the English selection' })
  await waitPump(pump, 2)
  const payBefore = countPath(requests, PATH.createNative)
  await page.click(`xpath=(//*[@role="tabpanel" and not(@hidden)]//tr[contains(., "898611252000800001")]//button[normalize-space(.)="Renew"])[1]`, { label: 'renew a card in English' })
  await waitForQr(page)
  await check('the English renewal belongs to the card that was clicked', (await renewedIccid(page, pump, requests)) === '898611252000800001', await renewedIccid(page, pump, requests))
  const qrText = await modalText(page)
  await check('the English dialog shows product, amount and the scan hint', ['Renew SIM Card', 'Scan with WeChat to pay', '36.00 CNY'].every(want => qrText.includes(want)), qrText)
  await shot(page, 'en-renew-qr.png')
  const paidText = await untilModal(page, pump, text => text.includes('Payment received, SIM card renewed'), 20000)
  await check('the English dialog ends in the paid state', paidText.includes('Payment received, SIM card renewed'), paidText)
  await check('the English flow sends one native order request', countPath(requests, PATH.createNative) === payBefore + 1)
  await page.click('xpath=(//*[contains(@class,"ui-modal")]//button[normalize-space(.)="Close"])[1]', { label: 'close the English dialog' })
  await page.waitForFunction(modalGone, undefined, { timeout: 10000 })
  await switchLocale(page, pump, 'zh-CN')
  const restored = await bodyText(page)
  await check('the locale returns to Chinese', restored.includes('待续费卡片') && !restored.includes('Cards to Renew'), restored.slice(0, 160))
}

async function runTableRegression(page: EgoPage, pump: Pump['pump']): Promise<void> {
  await page.goto(`${CFG.base}/#/workbench/application`, { timeout: 30000 })
  await waitPump(pump, 16)
  const table = await page.evaluate(() => {
    const element = document.querySelector('.data-table')
    return {
      hasTable: Boolean(element),
      checkboxes: element ? element.querySelectorAll('.ui-checkbox').length : -1,
      headers: element ? element.querySelectorAll('th').length : -1,
    }
  })
  await check('a table without selection renders no checkboxes', table.hasTable && table.checkboxes === 0, JSON.stringify(table))
  await check('a table without selection keeps its header cells', table.headers >= 2, JSON.stringify(table))
  await page.goto(`${CFG.base}/#/workbench/simcard`, { timeout: 30000 })
  await waitPump(pump, 16)
}

async function sidebarState(page: EgoPage): Promise<string> {
  return page.evaluate(() => {
    const item = [...document.querySelectorAll('.ui-menu-item')].find(node => node.textContent?.trim() === '流量卡')
    if (!item)
      return 'missing'
    return item.className.includes('ui-menu-item-disabled') ? 'disabled' : 'enabled'
  })
}

async function runReal(page: EgoPage, pump: Pump['pump'], requests: Requests): Promise<void> {
  await page.goto(`${CFG.base}/#/workbench/simcard`, { timeout: 30000 })
  await waitPump(pump, 24)
  await shot(page, 'real-cards.png')
  const text = await bodyText(page)
  await check('the real page renders for the owner', text.includes('流量卡') && !text.includes('仅企业主'), text.slice(0, 160))
  await check('the sidebar lists 流量卡 as enabled', (await sidebarState(page)) === 'enabled', await sidebarState(page))
  const list = [...requests.values()].find(request => pathOf(request.url) === PATH.simcardList && queryOf(request.url).get('size') === '10')
  await check(
    'the real cards list request succeeded with page and size',
    Boolean(list) && list?.status === 200 && queryOf(list?.url ?? '').get('page') === '0' && queryOf(list?.url ?? '').get('size') === '10',
    requestLines(requests).filter(line => line.includes(PATH.simcardList)).join(' | '),
  )
  const realRows = await rows(page)
  await check('the real table shows at least one card and at most one page', realRows.length >= 1 && realRows.length <= 10, `rows=${realRows.length}`)
  const tiles = await tileNumbers(page)
  await check(
    'the real tile counts are consistent',
    tiles.all >= 1 && tiles.month <= tiles.all && tiles.expired <= tiles.all,
    JSON.stringify(tiles),
  )
  await check(
    'the real count requests succeeded',
    [...requests.values()].filter(request => pathOf(request.url) === PATH.simcardList).every(request => request.status === 200),
  )

  const firstIccid = (realRows[0]?.match(/8986\d{11,}/) ?? [])[0]
  if (firstIccid) {
    await searchCards(page, pump, firstIccid)
    const realSearch = await rows(page)
    await check('a real ICCID search returns that card only', realSearch.length === 1 && (realSearch[0] ?? '').includes(firstIccid), realSearch.join(' | '))
    await shot(page, 'real-search.png')
    await clickRowCheckbox(page, firstIccid)
    await waitPump(pump, 2)
    const realExport = await exportFromTab(page, pump, requests, 1, '导出', 'export one real card')
    await check('a real selected export writes one row', xlsxRows(realExport.path) === 2, `rows=${xlsxRows(realExport.path)}`)
    await checkSharedStrings('the real export holds the selected card', realExport, [firstIccid])
    await page.click(activeButton('取消全选'), { label: 'clear the real selection' })
    await waitPump(pump, 2)
    await searchCards(page, pump, '')
  }

  await check(
    'loading and exporting the cards sends no write request',
    countPath(requests, PATH.createRenew) === 0 && countPath(requests, PATH.createNative) === 0,
  )
  await refreshShowsToast(page, pump, requests, 1, PATH.simcardList, 'the real cards refresh button')

  await page.click(buttonWith('续费订单'), { label: 'open the orders tab' })
  await waitPump(pump, 10)
  await shot(page, 'real-orders.png')
  const orders = [...requests.values()].filter(request => pathOf(request.url) === PATH.renewOrderList)
  await check(
    'the real orders request succeeded',
    orders.length >= 1 && orders.every(request => request.status === 200),
    requestLines(requests).filter(line => line.includes(PATH.renewOrderList)).join(' | '),
  )
  await refreshShowsToast(page, pump, requests, 2, PATH.renewOrderList, 'the real orders refresh button')
  await check(
    'both tabs together send no write request',
    countPath(requests, PATH.createRenew) === 0 && countPath(requests, PATH.createNative) === 0,
  )

  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true })
  await page.goto(`${CFG.base}/#/workbench/simcard`, { timeout: 30000 })
  await waitPump(pump, 16)
  await check('the real mobile view has no horizontal overflow', (await page.evaluate(overflow)) <= 0)
  await shot(page, 'real-mobile.png')
  await page.cdp('Emulation.clearDeviceMetricsOverride', {})
  await runEnglish(page, pump)
}

async function runEnglish(page: EgoPage, pump: Pump['pump']): Promise<void> {
  await switchLocale(page, pump, 'en')
  const cardsText = await bodyText(page)
  await check(
    'the real page renders in English',
    ['SIM Cards', 'Cards to Renew', 'Renewal Orders', 'To Renew', 'Due This Month'].every(want => cardsText.includes(want)),
    cardsText.slice(0, 240),
  )
  await shot(page, 'real-en-cards.png')
  await switchLocale(page, pump, 'zh-CN')
  const restored = await bodyText(page)
  await check('the real page returns to Chinese', restored.includes('待续费卡片'), restored.slice(0, 160))
}

mkdirSync(CFG.outDir, { recursive: true })
const task = await taskSpace(`weila-simcard-${CFG.mode}-${Math.floor(Date.now() / 1000)}`)
const page = task.page('p1')
const mocks: driver.DecideMock[] = []
const decide: driver.DecideMock = (url) => {
  for (const mock of mocks) {
    const hit = mock(url)
    if (hit)
      return hit
  }
  return null
}
const { pump, requests } = driver.makePump(page, decide)
await page.cdp('Network.enable')
await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })

try {
  await page.goto(`${CFG.base}/#/login`, { timeout: 30000 })
  await page.evaluate(() => localStorage.setItem('locale-name', 'zh-CN'))
  const landed = await driver.ensureLogin(page, CFG.base, CFG.account, CFG.password)
  if (landed.includes('#/login'))
    note(`FAIL login did not land on the console (${landed})`)
  else
    note(`PASS logged in (${driver.scrubUrl(landed)})`)
  if (CFG.mode === 'mock')
    await runMock(page, pump, requests, mocks)
  else
    await runReal(page, pump, requests)
}
catch (error) {
  note(`FAIL unexpected error: ${messageOf(error)}`)
}
finally {
  writeFileSync(join(CFG.outDir, 'requests.txt'), `${requestLines(requests).join('\n')}\n`)
  note(`EVIDENCE screenshots, assertions.log, requests.txt in ${CFG.outDir}`)
  const failed = failures()
  note(`RESULT ${CFG.mode} failures=${failed}`)
  writeFileSync(join(CFG.outDir, 'assertions.log'), `${lines.join('\n')}\n`)
  process.exitCode = failed === 0 ? 0 : 1
  if (failed === 0)
    await task.finish({ keep: [] })
  else
    console.log(`space ${task.spaceId} left open for debugging; finish it with taskSpace(${task.spaceId}).finish({keep:[]})`)
}
