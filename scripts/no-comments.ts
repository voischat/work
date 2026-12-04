import process from 'node:process'
import { runNoComments } from '../packages/oxlint-config/src/no-comments-scan.ts'

const problems = runNoComments({
  cwd: process.cwd(),
  roots: ['apps', 'packages', 'scripts', 'infra'],
  fix: process.argv.includes('--fix'),
})

for (const problem of problems) console.error(`${problem.path}:${problem.line}: unexpected comment`)

if (problems.length) process.exitCode = 1
