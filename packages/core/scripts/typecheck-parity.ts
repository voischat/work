import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

interface ExecFailure {
  status?: number | null
  stdout?: string | null
  stderr?: string | null
}

interface RunResult {
  status: number
  output: string
}

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)

function isExecFailure(error: unknown): error is ExecFailure {
  return typeof error === 'object' && error !== null && 'status' in error && 'stdout' in error
}

function loadedTypeScriptVersion(fromPackage: string): string {
  const entry = require.resolve(fromPackage, { paths: [PACKAGE] })

  return createRequire(entry)('typescript/package.json').version
}

function run(binary: string, args: string[]): RunResult {
  try {
    const output = execFileSync(join(PACKAGE, 'node_modules/.bin', binary), args, {
      cwd: PACKAGE,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })

    return { status: 0, output }
  } catch (error) {
    const failure = isExecFailure(error) ? error : {}

    return {
      status: failure.status ?? 1,
      output: `${failure.stdout ?? ''}${failure.stderr ?? ''}`,
    }
  }
}

function diagnostics(output: string): string[] {
  return [...output.matchAll(/^(.+?)\((\d+),(\d+)\): error (TS\d+): (.+)$/gm)]
    .map((match) => `${match[1]}(${match[2]},${match[3]}) ${match[4]} ${match[5]}`)
    .toSorted()
}

const problems: string[] = []
const coreTypeScript = require(join(PACKAGE, 'node_modules/typescript/package.json')).version

if (!coreTypeScript.startsWith('7.'))
  problems.push(`core resolves typescript ${coreTypeScript}, expected 7.x`)

const vueTscVersion = loadedTypeScriptVersion('vue-tsc')

if (!vueTscVersion.startsWith('6.'))
  problems.push(`vue-tsc resolves typescript ${vueTscVersion}, expected 6.x`)

const tsrs = run('tsrs', ['--noEmit', '--fast'])
const tsrsDiagnostics = diagnostics(tsrs.output)

if (tsrs.status !== 0 && tsrsDiagnostics.length === 0)
  problems.push(`tsrs exited ${tsrs.status} without diagnostics`)

console.log(`core typescript ${coreTypeScript}, tsrs diagnostics ${tsrsDiagnostics.length}`)

for (const problem of problems) console.error(problem)

process.exitCode = problems.length ? 1 : 0
