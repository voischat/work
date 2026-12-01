import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { chmod, mkdir, readFile, rm, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

export const CHROME70 = {
  revision: 587811,
  version: '70.0.3538.0',
  zipSha256: '2878816a49e2eeaac4f9e689d05668eb51d0e5e0d1c071756d3a4dfcf35cfcd0',
}

const CACHE_ROOT = path.join(homedir(), '.cache', 'weila-compat', `chromium-${CHROME70.revision}`)
const SNAPSHOTS = 'https://commondatastorage.googleapis.com/chromium-browser-snapshots'

function platformArchive() {
  if (process.platform !== 'darwin')
    throw new Error('The pinned Chrome 70 build is macOS-only. Add the Linux snapshot revision and sha256 before running this gate in CI.')
  return {
    url: `${SNAPSHOTS}/Mac/${CHROME70.revision}/chrome-mac.zip`,
    zip: 'chrome-mac.zip',
    binary: path.join('chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
  }
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stderr = ''
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    child.on('error', reject)
    child.on('close', code => code === 0
      ? resolve()
      : reject(new Error(`${command} exited ${code}: ${stderr}`)))
  })
}

async function sha256(file) {
  const hash = createHash('sha256')
  hash.update(await readFile(file))
  return hash.digest('hex')
}

async function download(url, file) {
  const response = await fetch(url)
  if (!response.ok)
    throw new Error(`Failed to download ${url}: ${response.status}`)
  await pipeline(Readable.fromWeb(response.body), createWriteStream(file))
}

export async function ensureChrome70() {
  if (process.env.CHROME70_PATH)
    return process.env.CHROME70_PATH

  const archive = platformArchive()
  const binaryPath = path.join(CACHE_ROOT, archive.binary)
  const binary = await stat(binaryPath).catch(() => null)
  if (binary)
    return binaryPath

  await mkdir(CACHE_ROOT, { recursive: true })
  const zipPath = path.join(CACHE_ROOT, archive.zip)
  const existing = await stat(zipPath).catch(() => null)
  const needsDownload = !existing || await sha256(zipPath) !== CHROME70.zipSha256
  if (needsDownload) {
    await rm(zipPath, { force: true })
    console.error(`downloading Chromium ${CHROME70.version} (revision ${CHROME70.revision})`)
    await download(archive.url, zipPath)
  }

  const digest = await sha256(zipPath)
  if (digest !== CHROME70.zipSha256) {
    await rm(zipPath, { force: true })
    throw new Error(`Chromium zip sha256 mismatch: ${digest}`)
  }

  await run('unzip', ['-q', '-o', zipPath, '-d', CACHE_ROOT])
  await chmod(binaryPath, 0o755)
  return binaryPath
}
