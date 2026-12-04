import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const ROOT_DOCS = [
  'AGENTS.md',
  'TESTING.md',
  'README.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'apps/website/AGENTS.md',
  'apps/website/README.md',
  'packages/core/AGENTS.md',
  'packages/core/README.md',
  'packages/ui/README.md',
  'packages/core/tests/integration/README.md',
]

const BUILTIN_SCRIPTS = new Set([
  'add',
  'approve',
  'audit',
  'bin',
  'deploy',
  'dlx',
  'exec',
  'i',
  'install',
  'link',
  'list',
  'ls',
  'outdated',
  'pack',
  'prune',
  'publish',
  'rebuild',
  'remove',
  'rm',
  'root',
  'store',
  'uninstall',
  'unlink',
  'up',
  'update',
  'why',
])

interface Manifest {
  dir: string
  name: string
  scripts: Set<string>
}

interface Problem {
  file: string
  line: number
  command: string
  reason: string
}

function readManifest(path: string): Manifest | undefined {
  if (!existsSync(path)) return undefined

  const manifest = JSON.parse(readFileSync(path, 'utf8'))

  return {
    dir: dirname(path),
    name: manifest.name ?? '',
    scripts: new Set(Object.keys(manifest.scripts ?? {})),
  }
}

function workspaceManifests(): Manifest[] {
  const manifests: Manifest[] = []
  const root = readManifest(join(ROOT, 'package.json'))

  if (root) manifests.push(root)

  for (const group of ['packages', 'apps']) {
    const groupDir = join(ROOT, group)

    if (!existsSync(groupDir)) continue

    for (const entry of readdirSync(groupDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue

      const manifest = readManifest(join(groupDir, entry.name, 'package.json'))

      if (manifest) manifests.push(manifest)
    }
  }

  return manifests
}

function markdownFiles(dir: string): string[] {
  if (!existsSync(dir)) return []

  const files: string[] = []

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)

    if (entry.isDirectory()) files.push(...markdownFiles(path))
    else if (entry.name.endsWith('.md')) files.push(path)
  }

  return files
}

function docPaths(): string[] {
  const docs = ROOT_DOCS.map((path) => join(ROOT, path))
  const skills = markdownFiles(join(ROOT, '.claude', 'skills'))

  return [...docs, ...skills].filter((path) => existsSync(path))
}

function commandTokens(command: string): string[] {
  const tokens = command
    .trim()
    .replace(/^\$\s+/, '')
    .split(/\s+/)
    .map((token) => token.replace(/^['"`]|['"`]$/g, ''))
    .filter(Boolean)

  const end = tokens.findIndex(
    (token) =>
      token.startsWith('<') ||
      token.startsWith('>') ||
      token.startsWith('|') ||
      token.startsWith('#') ||
      token.startsWith(';') ||
      token === '&&' ||
      token === '||' ||
      token.endsWith('\\'),
  )

  return end === -1 ? tokens : tokens.slice(0, end)
}

function nearestManifest(manifests: Manifest[], path: string): Manifest | undefined {
  let dir = dirname(resolve(ROOT, path))

  while (dir.startsWith(ROOT)) {
    const manifest = manifests.find((candidate) => candidate.dir === dir)

    if (manifest) return manifest
    if (dir === ROOT) break

    dir = dirname(dir)
  }

  return manifests.find((manifest) => manifest.dir === ROOT)
}

function checkCommand(
  command: string,
  file: string,
  line: number,
  manifests: Manifest[],
): Problem[] {
  const tokens = commandTokens(command)

  if (tokens[0] !== 'pnpm') return []

  let index = 1
  let sawRun = false
  let target: Manifest | undefined
  let filtered: Manifest | undefined

  while (index < tokens.length) {
    const token = tokens[index]

    if (token === 'run') {
      sawRun = true
      index++
      continue
    }

    if (token === '-C' || token === '--dir') {
      const dir = tokens[index + 1]

      if (!dir) return []

      target = manifests.find((manifest) => manifest.dir === join(ROOT, dir))

      if (!target) {
        return [{ file, line, command, reason: `no package.json under ${dir}` }]
      }

      index += 2
      continue
    }

    if (token === '--filter' || token === '-F') {
      const name = tokens[index + 1]

      if (!name) return []

      filtered = manifests.find((manifest) => manifest.name === name)

      if (!filtered) return []

      index += 2
      continue
    }

    if (token.startsWith('-')) {
      index++
      continue
    }

    break
  }

  const script = tokens[index]

  if (!script) return []

  if (script === 'exec' || script === 'dlx') return []

  const manifest = target ?? filtered ?? nearestManifest(manifests, file)
  const candidates = [manifest, manifests.find((candidate) => candidate.dir === ROOT)]

  if (!manifest) return []

  if (candidates.some((candidate) => candidate?.scripts.has(script))) return []
  if (!sawRun && !target && !filtered && BUILTIN_SCRIPTS.has(script)) return []

  return [
    {
      file,
      line,
      command,
      reason: `"${script}" is not a script in ${manifest.name || manifest.dir} or at the repo root`,
    },
  ]
}

function allFiles(dir: string): string[] {
  const files: string[] = []

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue

    const path = join(dir, entry.name)

    if (entry.isDirectory()) files.push(...allFiles(path))
    else files.push(path)
  }

  return files
}

function checkTestPath(token: string, file: string, line: number, files: string[]): Problem[] {
  if (token.includes('*') || token.includes('<') || token.startsWith('/')) return []

  const fromRoot = join(ROOT, token)
  const fromDoc = join(ROOT, dirname(file), token)
  const found =
    existsSync(fromRoot) || existsSync(fromDoc) || files.some((path) => path.endsWith(`/${token}`))

  if (found) return []

  return [{ file, line, command: token, reason: 'names a test file that does not exist' }]
}

export function auditDocument(path: string, source: string): Problem[] {
  const manifests = workspaceManifests()
  const files = ['packages', 'apps', 'scripts', '.claude'].flatMap((dir) =>
    allFiles(join(ROOT, dir)),
  )
  const problems: Problem[] = []
  let inFence = false

  source.split('\n').forEach((line, offset) => {
    const lineNumber = offset + 1
    const trimmed = line.trim()

    if (trimmed.startsWith('```')) {
      inFence = !inFence
      return
    }

    const commands = inFence
      ? trimmed.startsWith('pnpm ') || trimmed.startsWith('$ pnpm ')
        ? [trimmed]
        : []
      : [...line.matchAll(/`([^`]+)`/g)]
          .map((match) => match[1].trim())
          .filter((span) => span.startsWith('pnpm '))

    for (const command of commands) {
      problems.push(...checkCommand(command, path, lineNumber, manifests))
    }

    for (const match of line.matchAll(/[A-Za-z0-9_./-]*[A-Za-z0-9_-]\.(?:spec|test)\.ts\b/g)) {
      if (match.index > 0 && line[match.index - 1] === '*') continue

      problems.push(...checkTestPath(match[0], path, lineNumber, files))
    }
  })

  return problems
}

void test('every pnpm command named in agent docs exists', () => {
  const problems = docPaths().flatMap((path) =>
    auditDocument(path.replace(`${ROOT}/`, ''), readFileSync(path, 'utf8')),
  )

  assert.deepEqual(
    problems,
    [],
    problems
      .map((problem) => `${problem.file}:${problem.line} ${problem.reason}: ${problem.command}`)
      .join('\n'),
  )
})

void test('the audit rejects a documented script that does not exist', () => {
  const problems = auditDocument(
    'apps/website/README.md',
    '```sh\npnpm run definitely-missing\n```',
  )

  assert.equal(problems.length, 1)
  assert.match(problems[0].reason, /definitely-missing/)
})

void test('the audit rejects a documented test file that does not exist', () => {
  const problems = auditDocument('apps/website/AGENTS.md', '`machines.spec.ts`')

  assert.equal(problems.length, 1)
  assert.match(problems[0].reason, /does not exist/)
})
