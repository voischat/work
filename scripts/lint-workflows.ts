import { spawnSync } from 'node:child_process'

const JACTIONLINT_VERSION = '2.7.0'

function run(command: string, args: string[]): number {
  const result = spawnSync(command, args, { stdio: 'inherit' })

  return result.status ?? 1
}

function isAvailable(command: string, args: string[]): boolean {
  const result = spawnSync(command, args, { stdio: 'ignore' })

  return result.status === 0
}

if (isAvailable('jactionlint', ['--version'])) process.exit(run('jactionlint', []))

if (isAvailable('docker', ['info'])) {
  process.exit(
    run('docker', [
      'run',
      '--rm',
      '-v',
      `${process.cwd()}:/repo`,
      '-w',
      '/repo',
      `ghcr.io/jdx/jactionlint:${JACTIONLINT_VERSION}`,
    ]),
  )
}

console.error('jactionlint is not installed and Docker is not running')
process.exit(1)
