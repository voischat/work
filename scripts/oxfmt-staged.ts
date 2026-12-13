import { spawnSync } from 'node:child_process'
import process from 'node:process'

const result = spawnSync('oxfmt', process.argv.slice(2), { encoding: 'utf8' })

const output = `${result.stdout ?? ''}${result.stderr ?? ''}`

process.stdout.write(output)

if (result.status === 1 && output.includes('Expected at least one target file')) process.exit(0)

process.exit(result.status ?? 1)
