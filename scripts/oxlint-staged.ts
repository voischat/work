import { spawnSync } from 'node:child_process'
import process from 'node:process'

const result = spawnSync('oxlint', process.argv.slice(2), { encoding: 'utf8' })

const output = `${result.stdout ?? ''}${result.stderr ?? ''}`

process.stdout.write(output)

const ignoredEverywhere = result.status === 1 && output.includes('No files found to lint')

process.exit(ignoredEverywhere ? 0 : (result.status ?? 1))
