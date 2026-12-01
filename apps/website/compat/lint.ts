import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

interface Finding {
  file: string
  line: number
  rule: string
  message: string
  hint: string
}

interface Block {
  file: string
  code: string
  startLine: number
  start: number
  end: number
}

interface DvhFix {
  block: Block
  lineIndex: number
  line: string
}

interface Budget {
  apis?: { polyfilled?: string[], accepted?: Record<string, string> }
}

const here = import.meta.dirname
const appDir = path.resolve(here, '..')
const repoRoot = path.resolve(appDir, '../..')
const budgetPath = path.resolve(here, 'chrome70-budget.json')

const API_RULES: Array<{ name: string, pattern: RegExp }> = [
  { name: 'globalThis', pattern: /\bglobalThis\b/ },
  { name: 'queueMicrotask', pattern: /\bqueueMicrotask\s*\(/ },
  { name: 'Object.fromEntries', pattern: /Object\s*\.\s*fromEntries\s*\(/ },
  { name: 'Object.hasOwn', pattern: /Object\s*\.\s*hasOwn\s*\(/ },
  { name: 'Object.groupBy', pattern: /Object\s*\.\s*groupBy\s*\(/ },
  { name: 'Promise.allSettled', pattern: /Promise\s*\.\s*allSettled\s*\(/ },
  { name: 'Promise.any', pattern: /Promise\s*\.\s*any\s*\(/ },
  { name: 'Promise.withResolvers', pattern: /Promise\s*\.\s*withResolvers\s*\(/ },
  { name: 'String.prototype.replaceAll', pattern: /\.replaceAll\s*\(/ },
  { name: 'String.prototype.matchAll', pattern: /\.matchAll\s*\(/ },
  { name: 'Array.fromAsync', pattern: /Array\s*\.\s*fromAsync\s*\(/ },
  { name: 'Array.prototype.toSorted', pattern: /\.toSorted\s*\(/ },
  { name: 'Array.prototype.toReversed', pattern: /\.toReversed\s*\(/ },
  { name: 'Array.prototype.toSpliced', pattern: /\.toSpliced\s*\(/ },
  { name: 'Array.prototype.findLast', pattern: /\.findLast\s*\(/ },
  { name: 'Element.getAnimations', pattern: /\.getAnimations\s*\(/ },
  { name: 'Element.replaceChildren', pattern: /\.replaceChildren\s*\(/ },
  { name: 'Blob.prototype.arrayBuffer', pattern: /\.slice\s*\([^)]*\)\s*\.\s*arrayBuffer\s*\(/ },
  { name: 'structuredClone', pattern: /\bstructuredClone\s*\(/ },
  { name: 'crypto.randomUUID', pattern: /\.randomUUID\s*\(/ },
  { name: 'Intl.Segmenter', pattern: /Intl\s*\.\s*Segmenter\b/ },
  { name: 'Intl.ListFormat', pattern: /Intl\s*\.\s*ListFormat\b/ },
  { name: 'Intl.RelativeTimeFormat', pattern: /Intl\s*\.\s*RelativeTimeFormat\b/ },
  { name: 'Intl.DisplayNames', pattern: /Intl\s*\.\s*DisplayNames\b/ },
]

const FUNCTION_RULE = /\b(?:min|max|clamp)\(/
const DVH_RULE = /^\s*([\w-]+)\s*:[^;{}]*\d(?:\.\d+)?dvh\b/
const INLINE_STYLE_FUNCTION = /\b(?:style|body-style|width|height)\s*=\s*["'][^"']*\b(?:min|max|clamp)\(/
const HAS_SELECTOR = /:has\(/

const API_HINT = 'Add a Chrome 70 polyfill in apps/website/src/compat/chrome70.ts with a unit test, then list the API in apps/website/compat/chrome70-budget.json apis.polyfilled. If no faithful polyfill exists, use an older API or record the degradation in apis.accepted.'
const DVH_HINT = 'Chrome 70 drops dvh declarations. Declare the same property with vh on the previous line; --fix inserts it for simple declarations.'
const FUNCTION_HINT = 'Chrome 70 drops declarations using min(), max() or clamp(). Declare the same property with a literal fallback on the previous line.'
const HAS_HINT = 'Chrome 70 drops the whole rule for :has(). Use a marker class such as ui-form-item-actions, or restructure the selector.'
const INLINE_HINT = 'Chrome 70 drops inline min(), max() and clamp() values. Move the value into an authored CSS rule with a literal fallback.'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function cssBlocks(file: string, text: string): Block[] {
  if (file.endsWith('.vue')) {
    const blocks: Block[] = []
    const pattern = /<style[^>]*>([\s\S]*?)<\/style>/g
    let match: RegExpExecArray | null = pattern.exec(text)
    while (match) {
      const code = match[1] ?? ''
      const start = match.index + match[0].indexOf('>') + 1
      blocks.push({
        file,
        code,
        startLine: text.slice(0, start).split('\n').length,
        start,
        end: start + code.length,
      })
      match = pattern.exec(text)
    }
    return blocks
  }
  return [
    {
      file,
      code: text,
      startLine: 1,
      start: 0,
      end: text.length,
    },
  ]
}

function hasFallback(lines: string[], lineIndex: number, property: string, valuePattern: RegExp): boolean {
  const propertyPattern = new RegExp(`^\\s*${escapeRegExp(property)}\\s*:`)
  const start = Math.max(0, lineIndex - 8)
  for (let index = lineIndex - 1; index >= start; index--) {
    const line = lines[index]!
    if (propertyPattern.test(line) && valuePattern.test(line))
      return true
  }
  return false
}

function scanBlock(block: Block, fixes: DvhFix[] | null): Finding[] {
  const findings: Finding[] = []
  const lines = block.code.split('\n')
  for (const [index, line] of lines.entries()) {
    if (HAS_SELECTOR.test(line)) {
      findings.push({
        file: block.file,
        line: block.startLine + index,
        rule: 'css-has',
        message: ':has() selector',
        hint: HAS_HINT,
      })
    }
    const dvh = DVH_RULE.exec(line)
    if (dvh && !hasFallback(lines, index, dvh[1]!, /\d(?:\.\d+)?vh\b/)) {
      findings.push({
        file: block.file,
        line: block.startLine + index,
        rule: 'css-dvh-no-fallback',
        message: `dvh without a vh fallback on ${dvh[1]}`,
        hint: DVH_HINT,
      })
      fixes?.push({
        block,
        lineIndex: index,
        line: line.replace(/dvh/g, 'vh'),
      })
    }
    if (FUNCTION_RULE.test(line)) {
      const declaration = /^\s*([\w-]+)\s*:/.exec(line)
      if (declaration) {
        const property = declaration[1]!
        const propertyPattern = new RegExp(`^\\s*${escapeRegExp(property)}\\s*:`)
        const hasLiteral = lines.slice(Math.max(0, index - 8), index).some(previous => propertyPattern.test(previous) && !FUNCTION_RULE.test(previous))
        if (!hasLiteral) {
          findings.push({
            file: block.file,
            line: block.startLine + index,
            rule: 'css-function-no-fallback',
            message: `${property} uses min/max/clamp without a literal fallback`,
            hint: FUNCTION_HINT,
          })
        }
      }
    }
  }
  return findings
}

function scanSourceText(file: string, text: string, allowed: Set<string>): Finding[] {
  const findings: Finding[] = []
  const lines = text.split('\n')
  for (const [index, line] of lines.entries()) {
    if (/\.(?:ts|mts)$/.test(file) && HAS_SELECTOR.test(line)) {
      findings.push({
        file,
        line: index + 1,
        rule: 'css-has',
        message: ':has() selector',
        hint: HAS_HINT,
      })
    }
    if (INLINE_STYLE_FUNCTION.test(line)) {
      findings.push({
        file,
        line: index + 1,
        rule: 'inline-style-function',
        message: 'inline min/max/clamp value',
        hint: INLINE_HINT,
      })
    }
    for (const api of API_RULES) {
      if (api.pattern.test(line) && !allowed.has(api.name)) {
        findings.push({
          file,
          line: index + 1,
          rule: 'js-api',
          message: `${api.name} is not available in Chrome 70`,
          hint: API_HINT,
        })
      }
    }
  }
  return findings
}

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'artifacts')
      continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory())
      files.push(...await listFiles(full))
    else
      files.push(full)
  }
  return files
}

function isCssFile(file: string): boolean {
  return /\.(?:vue|css|less|pcss)$/.test(file)
}

function isSourceFile(file: string): boolean {
  return /\.(?:ts|mts|vue)$/.test(file)
}

async function loadAllowedApis(): Promise<Set<string>> {
  try {
    const budget = JSON.parse(await readFile(budgetPath, 'utf8')) as Budget
    return new Set([
      ...(budget.apis?.polyfilled ?? []),
      ...Object.keys(budget.apis?.accepted ?? {}),
    ])
  }
  catch {
    return new Set()
  }
}

async function collectFiles(): Promise<string[]> {
  const roots = [
    path.join(appDir, 'src'),
    path.join(appDir, 'unocss'),
    path.join(repoRoot, 'packages/ui/src'),
  ]
  const files: string[] = []
  for (const root of roots)
    files.push(...await listFiles(root))
  return files.sort()
}

function relative(file: string): string {
  return path.relative(repoRoot, file)
}

async function scan(fix: boolean): Promise<{ findings: Finding[], fixes: number }> {
  const allowed = await loadAllowedApis()
  const files = await collectFiles()
  const findings: Finding[] = []
  const fixesByFile = new Map<string, DvhFix[]>()

  for (const file of files) {
    const text = await readFile(file, 'utf8')
    if (isSourceFile(file))
      findings.push(...scanSourceText(relative(file), text, allowed))
    if (!isCssFile(file))
      continue
    const blocks = cssBlocks(file, text)
    for (const block of blocks) {
      const fixes: DvhFix[] | null = fix
        ? []
        : null
      findings.push(...scanBlock({
        ...block,
        file: relative(file),
      }, fixes))
      if (fixes && fixes.length > 0) {
        fixesByFile.set(file, [
          ...(fixesByFile.get(file) ?? []),
          ...fixes,
        ])
      }
    }
  }

  let applied = 0
  for (const [file, fixes] of fixesByFile) {
    const text = await readFile(file, 'utf8')
    const byBlock = new Map<Block, DvhFix[]>()
    for (const fix of fixes) {
      byBlock.set(fix.block, [
        ...(byBlock.get(fix.block) ?? []),
        fix,
      ])
    }
    let next = text
    const replacements: Array<{ start: number, end: number, code: string }> = []
    for (const [block, blockFixes] of byBlock) {
      const lines = block.code.split('\n')
      for (const fix of [...blockFixes].sort((a, b) => b.lineIndex - a.lineIndex)) {
        lines.splice(fix.lineIndex, 0, fix.line)
        applied++
      }
      replacements.push({
        start: block.start,
        end: block.end,
        code: lines.join('\n'),
      })
    }
    for (const replacement of replacements.sort((a, b) => b.start - a.start))
      next = next.slice(0, replacement.start) + replacement.code + next.slice(replacement.end)
    await writeFile(file, next)
  }

  return { findings, fixes: applied }
}

function selfTest(): void {
  const allowed = new Set(['Object.hasOwn'])
  const emptyBudget = new Set<string>()
  const checkBlock = (code: string): Finding[] => scanBlock({
    file: 'test.css',
    code,
    startLine: 1,
    start: 0,
    end: code.length,
  }, null)
  const cases: Array<[string, boolean]> = [
    ['a:has(b) { color: red }', true],
    ['a {\n  height: 100dvh;\n}', true],
    ['a {\n  height: 100vh;\n  height: 100dvh;\n}', false],
    ['a {\n  width: min(1px, 2vw);\n}', true],
    ['a {\n  width: 2vw;\n  width: min(1px, 2vw);\n}', false],
  ]
  const failures: string[] = []
  for (const [code, expected] of cases) {
    if ((checkBlock(code).length > 0) !== expected)
      failures.push(`css: ${code.replace(/\n/g, ' ')}`)
  }
  if (scanSourceText('test.ts', 'structuredClone(value)', emptyBudget).length === 0)
    failures.push('api: structuredClone was not detected')
  if (scanSourceText('test.ts', 'Object.hasOwn(value, "x")', allowed).length > 0)
    failures.push('api: polyfilled Object.hasOwn was rejected')
  if (failures.length > 0) {
    console.error('self-test FAILED')
    for (const failure of failures)
      console.error(`  ${failure}`)
    process.exit(1)
  }
  console.log(`self-test passed (${cases.length + 2} calibration cases)`)
}

async function main(): Promise<void> {
  if (process.argv.includes('--self-test')) {
    selfTest()
    return
  }
  const fix = process.argv.includes('--fix')
  let result = await scan(fix)
  if (fix && result.fixes > 0) {
    console.log(`applied ${result.fixes} vh fallback(s)`)
    result = await scan(false)
  }
  if (result.findings.length === 0) {
    console.log('compatibility lint: no findings')
    return
  }
  for (const finding of result.findings)
    console.log(`${finding.file}:${finding.line}  [${finding.rule}] ${finding.message}\n  hint: ${finding.hint}`)
  console.error(`\ncompatibility lint: ${result.findings.length} finding(s)`)
  process.exitCode = 1
}

main().catch((error) => {
  console.error('compatibility lint crashed', error)
  process.exit(1)
})
