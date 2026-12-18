import { existsSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import process from 'node:process'

interface TestNamingRule {
  directory: string
  allowed: RegExp
}

const RULES: TestNamingRule[] = [
  { directory: 'packages/core/src', allowed: /\.(behavior|property|functional)\.spec\.ts$/ },
  {
    directory: 'packages/core-runtime/src',
    allowed: /\.(behavior|property|functional)\.spec\.ts$/,
  },
  { directory: 'packages/ui/src', allowed: /\.(behavior|property|functional)\.spec\.ts$/ },
  { directory: 'packages/polyfill/src', allowed: /\.(behavior|property|functional)\.spec\.ts$/ },
  { directory: 'apps/website/src', allowed: /\.(behavior|property|functional)\.test\.ts$/ },
]

const TEST_FILE = /\.(spec|test)\.ts$/

const root = process.argv[2] ?? process.cwd()
const violations: string[] = []
let testFiles = 0

function walk(directory: string): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)

    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') walk(path)
    } else if (TEST_FILE.test(entry.name)) {
      testFiles++

      const rule = RULES.find((candidate) => path.startsWith(join(root, candidate.directory)))

      if (rule && !rule.allowed.test(entry.name)) {
        violations.push(
          `${relative(root, path)}: name the tier as .behavior, .functional or .property`,
        )
      }
    }
  }
}

for (const rule of RULES) {
  const directory = join(root, rule.directory)

  if (existsSync(directory)) walk(directory)
}

if (violations.length > 0) {
  process.stderr.write(`${violations.join('\n')}\n`)
  process.exit(1)
}

process.stdout.write(`${testFiles} product tests carry a behavior, functional or property name\n`)
