import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright'

const DIST = fileURLToPath(new URL('../dist', import.meta.url))
const RUNS = Number(process.env.RUNS ?? 5)
const ENTRY = process.env.ENTRY ?? 'sdk.mjs'
const CPU_THROTTLE = Number(process.env.CPU_THROTTLE ?? 4)

const FAST_3G = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
}

const MIME = new Map([
  ['.mjs', 'text/javascript'],
  ['.js', 'text/javascript'],
  ['.wasm', 'application/wasm'],
  ['.json', 'application/json'],
])

const server = createServer(async (request, response) => {
  const path = normalize(join(DIST, (request.url ?? '/').split('?')[0]))

  if (!path.startsWith(DIST)) {
    response.writeHead(403).end()

    return
  }

  if ((request.url ?? '').startsWith('/blank.html')) {
    response.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' })
    response.end('<!doctype html><html><body></body></html>')

    return
  }

  try {
    const body = await readFile(path)
    const acceptsGzip = (request.headers['accept-encoding'] ?? '').includes('gzip')
    const payload = acceptsGzip ? gzipSync(body, { level: 9 }) : body

    const baseHeaders = {
      'content-type': MIME.get(extname(path)) ?? 'application/octet-stream',
      'content-length': payload.length,
      'cache-control': 'no-store',
    }

    response.writeHead(
      200,
      acceptsGzip ? { ...baseHeaders, 'content-encoding': 'gzip' } : baseHeaders,
    )
    response.end(payload)
  } catch {
    response.writeHead(404).end()
  }
})

await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))

const address = server.address()

// oxlint-disable-next-line anti-slop/no-runtime-typeof -- a bound Node socket returns AddressInfo | string | null
if (address === null || typeof address === 'string')
  throw new Error('load bench server did not bind a TCP port')

const port = address.port
const browser = await chromium.launch()
const samples: Array<{ wallMs: number; transferBytes: number; decodedBytes: number }> = []

for (let run = 0; run < RUNS; run++) {
  const context = await browser.newContext()
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)

  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', FAST_3G)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_THROTTLE })
  await page
    .goto(`http://127.0.0.1:${port}/blank.html`)
    .catch(() => page.setContent('<html><body></body></html>'))

  const result = await page.evaluate(async (entry) => {
    performance.setResourceTimingBufferSize(200)
    const start = performance.now()

    await import(`/${entry}`)

    const wallMs = performance.now() - start

    const lastEntry = performance
      .getEntriesByName(`http://127.0.0.1:${location.port}/${entry}`)
      .at(-1)

    const resource = lastEntry instanceof PerformanceResourceTiming ? lastEntry : undefined

    return {
      wallMs,
      transferBytes: resource?.transferSize ?? 0,
      decodedBytes: resource?.decodedBodySize ?? 0,
    }
  }, ENTRY)

  samples.push(result)
  await context.close()
}

await browser.close()

server.close()

const median = (values: number[]) =>
  values.toSorted((left, right) => left - right)[Math.floor(values.length / 2)] ?? 0

const summary = {
  entry: ENTRY,
  runs: RUNS,
  cpuThrottle: CPU_THROTTLE,
  network: 'Fast 3G (1.6 Mbps down, 150 ms RTT)',
  loadMs: {
    median: median(samples.map((sample) => sample.wallMs)),
    samples: samples.map((sample) => Number(sample.wallMs.toFixed(1))),
  },
  transferKB: {
    median: median(samples.map((sample) => sample.transferBytes)) / 1024,
    samples: samples.map((sample) => Math.round(sample.transferBytes / 1024)),
  },
  decodedKB: {
    median: median(samples.map((sample) => sample.decodedBytes)) / 1024,
    samples: samples.map((sample) => Math.round(sample.decodedBytes / 1024)),
  },
}

process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)
