import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import postcss from 'postcss'

type Scope = 'website' | 'ui'

interface Row {
  file: string
  actual: number
  allowed: number
}

interface Budget {
  website: Record<string, number>
  ui: Record<string, number>
}

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const WEBSITE = dirname(SCRIPT_DIR)
const REPO = dirname(dirname(WEBSITE))
const BUDGET_FILE = join(SCRIPT_DIR, 'dark-theme-budget.json')
const TOKENS_FILE = join(WEBSITE, 'src/styles/tokens.css')
const UI_TOKENS_FILE = join(REPO, 'packages/ui/src/style.postcss.css')
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git'])

const NAMED_COLORS = [
  'red',
  'blue',
  'green',
  'orange',
  'white',
  'black',
  'gray',
  'grey',
  'yellow',
  'silver',
  'maroon',
  'olive',
  'lime',
  'aqua',
  'teal',
  'navy',
  'fuchsia',
  'purple',
]
const NON_COLOR_TOKENS = [
  /^--ui-font-family$/,
  /^--ui-font-size$/,
  /^--ui-line-height$/,
  /^--ui-radius-/,
  /^--ui-control-height$/,
  /^--ui-z-/,
]

const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})\b/gi
const NAMED = new RegExp(`(?<![\\w$@-])(?:${NAMED_COLORS.join('|')})(?![\\w-])`, 'gi')
const UTILITY = /\b(?:bg|text|border|ring|outline|decoration|divide|shadow|fill|stroke|from|via|to)-(?:white|black|red|blue|green|orange|yellow|pink|gray|grey|slate|zinc|stone|neutral|amber|lime|emerald|teal|cyan|sky|indigo|violet|fuchsia|rose)(?:-\d{2,3})?(?:\/\d{1,3})?\b/gi
const STRING = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g
const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style>/g
const CSS_COMMENT = /\/\*[\s\S]*?\*\//g
const HTML_COMMENT = /<!--[\s\S]*?-->/g
const CHROME70_PATTERNS = [/light-dark\s*\(/g, /:has\s*\(/g]
const VAR_IN_CLASS = [
  /(?<=[A-Za-z][\w-]*)-\[var\(--ui-color-(?!rgb)[a-z0-9-]+\)\]/g,
  /shadow-\[var\(--ui-shadow-popup\)\]/g,
  /(?<=[A-Za-z][\w-]*)-\(--wl-[a-z0-9-]+\)/g,
]

function walk(dir: string, accept: (name: string) => boolean, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name))
        walk(join(dir, entry.name), accept, out)
    }
    else if (entry.isFile() && accept(entry.name)) {
      out.push(join(dir, entry.name))
    }
  }
  return out
}

function collectFiles(): string[] {
  return [
    ...walk(join(WEBSITE, 'src'), name => /\.(?:vue|ts|less|css)$/.test(name)),
    ...walk(join(WEBSITE, 'unocss'), name => name.endsWith('.ts')),
    join(WEBSITE, 'unocss.config.ts'),
    join(WEBSITE, 'index.html'),
    ...walk(join(WEBSITE, 'testing'), name => /\.(?:vue|ts)$/.test(name)),
    ...walk(join(REPO, 'packages/ui/src'), name => /\.(?:vue|ts|css)$/.test(name)),
  ]
}

function scopeOf(rel: string): Scope | null {
  if (rel.startsWith('apps/website/'))
    return 'website'
  if (rel.startsWith('packages/ui/'))
    return 'ui'
  return null
}

function countMatches(text: string, re: RegExp): number {
  return [
    ...text.matchAll(re),
  ].length
}

function colorFuncCount(text: string): number {
  let count = 0
  const re = /\b(?:rgba?|hsla?)\s*\(/g
  let match = re.exec(text)
  while (match) {
    const open = match.index + match[0].length
    let depth = 1
    let end = open
    while (end < text.length && depth > 0) {
      const ch = text[end]
      depth += ch === '('
        ? 1
        : ch === ')'
          ? -1
          : 0
      end++
    }
    if (!text.slice(open, end - 1).includes('var(--'))
      count++
    match = re.exec(text)
  }
  return count
}

function stringNamedCount(text: string): number {
  let count = 0
  for (const match of text.matchAll(STRING)) count += countMatches(match[0].slice(1, -1), NAMED)
  return count
}

function scanFile(file: string, content: string): number {
  if (file === TOKENS_FILE || file === UI_TOKENS_FILE)
    return 0
  const isVue = file.endsWith('.vue')
  const isCssLike = /\.(?:less|css)$/.test(file)
  const isHtml = file.endsWith('.html')
  let text = content.replace(CSS_COMMENT, ' ')
  if (isVue || isHtml)
    text = text.replace(HTML_COMMENT, ' ')
  let count = countMatches(text, HEX) + colorFuncCount(text) + countMatches(text, UTILITY)
  if (isCssLike || isHtml) {
    count += countMatches(text, NAMED)
  }
  else if (isVue) {
    const blocks: string[] = []
    let match = STYLE_BLOCK.exec(text)
    while (match) {
      blocks.push(match[1])
      match = STYLE_BLOCK.exec(text)
    }
    const withoutStyles = text.replace(STYLE_BLOCK, ' ')
    for (const block of blocks) count += countMatches(block, NAMED)
    count += stringNamedCount(withoutStyles)
  }
  else {
    count += stringNamedCount(text)
  }
  return count
}

function isColorToken(name: string): boolean {
  return !NON_COLOR_TOKENS.some(re => re.test(name))
}

function collectTheme(css: string, selector: string): { names: Set<string>, colorScheme: string | null } {
  const names = new Set<string>()
  let colorScheme: string | null = null
  const ast = postcss.parse(css)
  ast.walkRules((rule) => {
    if (!rule.selectors.map(s => s.trim()).includes(selector))
      return
    for (const node of rule.nodes ?? []) {
      if (node.type === 'decl') {
        if (node.prop.startsWith('--ui-color-'))
          names.add(node.prop)
        if (node.prop === 'color-scheme')
          colorScheme = node.value
      }
    }
  })
  return { names, colorScheme }
}

function checkParity(): string[] {
  const css = readFileSync(TOKENS_FILE, 'utf8').replace(CSS_COMMENT, ' ')
  const light = collectTheme(css, ':root')
  const dark = collectTheme(css, 'html.dark')
  const problems: string[] = []
  for (const name of [...light.names].filter(isColorToken).filter(n => !dark.names.has(n)))
    problems.push(`${name} declared in :root but missing from html.dark`)
  for (const name of [...dark.names].filter(isColorToken).filter(n => !light.names.has(n)))
    problems.push(`${name} declared in html.dark but missing from :root`)
  if ([...dark.names].some(isColorToken)) {
    if (light.colorScheme !== 'light')
      problems.push(':root must declare color-scheme: light')
    if (dark.colorScheme !== 'dark')
      problems.push('html.dark must declare color-scheme: dark')
  }
  return problems
}

function patternProblems(
  label: string,
  patterns: RegExp[],
  files: string[],
  contents: Map<string, string>,
  skipCss: boolean,
): string[] {
  const problems: string[] = []
  for (const file of files) {
    if (skipCss && /\.(?:css|less)$/.test(file))
      continue
    const text = contents.get(file) ?? ''
    for (const pattern of patterns) {
      const re = new RegExp(pattern.source, 'g')
      let match = re.exec(text)
      while (match) {
        const line = text.slice(0, match.index).split('\n').length
        problems.push(`${relative(REPO, file).split(sep).join('/')}:${line} ${match[0].trim()}`)
        match = re.exec(text)
      }
    }
  }
  return problems
}

function readBudget(): Budget {
  const empty: Budget = { website: {}, ui: {} }
  let raw: string
  try {
    raw = readFileSync(BUDGET_FILE, 'utf8')
  }
  catch {
    return empty
  }
  try {
    const parsed = JSON.parse(raw) as Budget
    return { website: parsed.website ?? {}, ui: parsed.ui ?? {} }
  }
  catch {
    console.error(`Malformed budget file ${relative(REPO, BUDGET_FILE).split(sep).join('/')}; run with --seed.`)
    process.exit(1)
  }
}

function printTable(rows: Row[]): void {
  const width = Math.max(...rows.map(row => row.file.length), 4)
  console.log(`file${' '.repeat(width - 4)}  actual  budget  delta`)
  for (const row of rows) {
    const delta = row.actual - row.allowed
    const deltaText = delta > 0
      ? `+${delta}`
      : `${delta}`
    const line = `${row.file.padEnd(width)
    }  ${String(row.actual).padStart(6)}  ${String(row.allowed).padStart(6)}  ${deltaText.padStart(5)}`
    console.log(line)
  }
}

function main(): void {
  const args = process.argv.slice(2)
  const seed = args.includes('--seed')
  const unknown = args.filter(arg => arg !== '--seed' && arg !== '--help')
  if (args.includes('--help') || unknown.length > 0) {
    console.log('Usage: node scripts/check-dark-theme.ts [--seed]')
    console.log('  default  enforce apps/website/scripts/dark-theme-budget.json against the current tree')
    console.log('  --seed   rewrite the budget from the current tree')
    process.exitCode = unknown.length > 0
      ? 1
      : 0
    return
  }

  const files = collectFiles()
  const contents = new Map(files.map(file => [
    file,
    readFileSync(file, 'utf8'),
  ]))
  const counts = new Map<string, number>()
  for (const file of files) {
    const rel = relative(REPO, file).split(sep).join('/')
    if (!scopeOf(rel))
      continue
    const count = scanFile(file, contents.get(file) ?? '')
    if (count > 0)
      counts.set(rel, count)
  }

  const parityProblems = checkParity()
  const chrome70 = patternProblems('chrome70', CHROME70_PATTERNS, files, contents, false)
  const varInClass = patternProblems('varclass', VAR_IN_CLASS, files, contents, true)

  const rows: Row[] = []
  const problems: string[] = []
  const byFile = (a: Row, b: Row) => a.file.localeCompare(b.file)
  if (seed) {
    const budget: Budget = { website: {}, ui: {} }
    for (const [file, count] of [...counts].sort(([a], [b]) => a.localeCompare(b)))
      budget[scopeOf(file) as Scope][file] = count
    writeFileSync(BUDGET_FILE, `${JSON.stringify(budget, null, 2)}\n`)
    for (const [file, actual] of [...counts].sort(([a], [b]) => a.localeCompare(b)))
      rows.push({ file, actual, allowed: actual })
    console.log(`Wrote ${relative(REPO, BUDGET_FILE).split(sep).join('/')} with ${rows.length} entries.`)
  }
  else {
    const budget = readBudget()
    const seen = new Set<string>()
    for (const [file, actual] of counts) {
      const allowed = budget.website[file] ?? budget.ui[file] ?? 0
      rows.push({ file, actual, allowed })
      seen.add(file)
      if (actual > allowed)
        problems.push(`${file}: ${actual} violations over budget ${allowed}`)
      else if (actual < allowed)
        problems.push(`${file}: budget ${allowed} is stale, actual ${actual}; shrink it`)
    }
    for (const entries of [budget.website, budget.ui]) {
      for (const [file, allowed] of Object.entries(entries)) {
        if (seen.has(file))
          continue
        rows.push({ file, actual: 0, allowed })
        problems.push(`${file}: budget ${allowed} is stale, actual 0; shrink it`)
      }
    }
    rows.sort(byFile)
  }

  printTable(rows)
  for (const problem of parityProblems) console.error(`parity: ${problem}`)
  for (const problem of chrome70) console.error(`chrome70: ${problem}`)
  for (const problem of varInClass) console.error(`varclass: ${problem}`)
  for (const problem of problems) console.error(`budget: ${problem}`)

  const failed = !seed && (parityProblems.length > 0 || chrome70.length > 0 || varInClass.length > 0 || problems.length > 0)
  if (seed) {
    if (parityProblems.length > 0)
      console.log('note: token parity is failing on the current tree; budget written anyway')
    if (chrome70.length > 0)
      console.log('note: chrome70 rejects found on the current tree; budget written anyway')
  }
  process.exitCode = failed ? 1 : 0
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  main()
