import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import * as acorn from 'acorn'

interface Finding {
  file?: string
  kind: string
  detail: string
}

interface CssFinding {
  file: string
  feature: string
  count: number
}

interface Usage {
  count: number
  files: Set<string>
}

interface Budget {
  css?: Record<string, { budget: number, reason: string }>
}

interface Polyfills {
  polyfilled?: string[]
  accepted?: Record<string, string>
}

interface Asset {
  name: string
  code: string
}

interface CssReport {
  feature: string
  count: number
  budget: number
  reason: string
  note?: string
}

const here = import.meta.dirname
const appDir = path.resolve(here, '../../../apps/website')
const distDir = process.env.WEILA_COMPAT_DIST || path.resolve(appDir, 'dist')
const assetsDir = path.resolve(distDir, 'assets')
const budgetPath = path.resolve(here, 'chrome70-budget.json')
const polyfillsPath = path.resolve(appDir, 'src/compat/polyfills.json')

const MEMBER_APIS: Record<string, string> = {
  fromEntries: 'Object.fromEntries',
  hasOwn: 'Object.hasOwn',
  allSettled: 'Promise.allSettled',
  replaceAll: 'String.prototype.replaceAll',
  matchAll: 'String.prototype.matchAll',
  getAnimations: 'Element.getAnimations',
  replaceChildren: 'Element.replaceChildren',
  randomUUID: 'crypto.randomUUID',
  toSorted: 'Array.prototype.toSorted',
  toReversed: 'Array.prototype.toReversed',
  toSpliced: 'Array.prototype.toSpliced',
  findLast: 'Array.prototype.findLast',
  findLastIndex: 'Array.prototype.findLastIndex',
  relativeTimeFormat: 'Intl.RelativeTimeFormat',
  listFormat: 'Intl.ListFormat',
  segmenter: 'Intl.Segmenter',
  displayNames: 'Intl.DisplayNames',
}

const GLOBAL_APIS = [
  'globalThis',
  'queueMicrotask',
  'WeakRef',
  'FinalizationRegistry',
  'structuredClone',
  'AggregateError',
]

const CSS_FEATURES: Record<string, RegExp> = {
  'flex-gap': /\bgap:/g,
  'dvh-unit': /\d(?:\.\d+)?dvh\b/g,
  'min-max-clamp': /\b(?:min|max|clamp)\(/g,
  'inset-shorthand': /(?:^|[;{])inset:/g,
  'backdrop-filter': /backdrop-filter:/g,
  'where-selector': /:where\(/g,
  'layer-at-rule': /@layer\b/g,
  'logical-properties': /(?:margin|padding|border)-(?:inline|block)(?:-start|-end)?:/g,
  'aspect-ratio': /aspect-ratio:/g,
  'is-selector': /:is\(/g,
  'focus-visible': /:focus-visible/g,
  'has-selector': /:has\(/g,
  'prefers-color-scheme': /prefers-color-scheme/g,
}

function walk(node: any, visit: (node: any) => void): void {
  const stack = [node]
  while (stack.length > 0) {
    const current = stack.pop()
    if (!current || typeof current !== 'object')
      continue
    if (typeof current.type === 'string')
      visit(current)
    for (const key of Object.keys(current)) {
      if (key === 'type' || key === 'start' || key === 'end' || key === 'loc')
        continue
      const value = current[key]
      if (Array.isArray(value))
        stack.push(...value)
      else if (value && typeof value === 'object')
        stack.push(value)
    }
  }
}

function syntaxFindings(code: string, file = '<memory>'): Finding[] {
  let ast: any
  try {
    ast = acorn.parse(code, { ecmaVersion: 2020, sourceType: 'module' })
  }
  catch (error) {
    return [
      { file, kind: 'parse-error', detail: (error as Error).message },
    ]
  }

  const findings: Finding[] = []
  walk(ast, (node) => {
    if (node.type === 'ChainExpression')
      findings.push({ file, kind: 'optional-chaining', detail: 'optional chaining is Chrome 80+' })
    else if (node.type === 'LogicalExpression' && node.operator === '??')
      findings.push({ file, kind: 'nullish-coalescing', detail: 'nullish coalescing is Chrome 80+' })
    else if (node.type === 'AssignmentExpression' && ['&&=', '||=', '??='].includes(node.operator))
      findings.push({ file, kind: 'logical-assignment', detail: 'logical assignment is Chrome 85+' })
    else if (node.type === 'PropertyDefinition' || node.type === 'PrivateIdentifier')
      findings.push({ file, kind: 'class-fields', detail: 'class fields and private names are Chrome 72+' })
  })
  return findings
}

function apiFindings(code: string, file = '<memory>'): Finding[] {
  let ast: any
  try {
    ast = acorn.parse(code, { ecmaVersion: 2020, sourceType: 'module' })
  }
  catch {
    return []
  }

  const detected = new Set<string>()
  walk(ast, (node) => {
    if (node.type === 'Identifier' && GLOBAL_APIS.includes(node.name)) {
      detected.add(node.name)
    }
    else if (node.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier' && Object.hasOwn(MEMBER_APIS, node.property.name)) {
      detected.add(MEMBER_APIS[node.property.name]!)
    }
    else if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && !node.callee.computed) {
      const method = node.callee.property.type === 'Identifier'
        ? node.callee.property.name
        : ''
      const target = node.callee.object
      if ((method === 'arrayBuffer' || method === 'text') && target.type === 'CallExpression' && target.callee.type === 'MemberExpression' && !target.callee.computed && target.callee.property.type === 'Identifier' && target.callee.property.name === 'slice')
        detected.add(`Blob.prototype.${method}`)
    }
  })
  return [...detected].map(api => ({ file, kind: 'missing-api', detail: api }))
}

const EMBEDDED_MARKERS = ['new WebSocket(', 'registerProcessor(', 'importScripts(']

function embeddedFindings(code: string, file = '<memory>'): Finding[] {
  let ast: any
  try {
    ast = acorn.parse(code, { ecmaVersion: 2020, sourceType: 'module' })
  }
  catch {
    return []
  }

  const findings: Finding[] = []
  const seen = new Set<string>()
  const check = (source: string, label: string): void => {
    if (!EMBEDDED_MARKERS.some(marker => source.includes(marker)) || seen.has(source))
      return
    seen.add(source)
    findings.push(...syntaxFindings(source, `${file}:${label}`))
  }

  walk(ast, (node) => {
    if (node.type === 'TemplateLiteral') {
      if (node.expressions.length === 0)
        check(node.quasis[0]?.value.cooked ?? '', 'embedded-script')
      else if (node.quasis.some((quasi: any) => EMBEDDED_MARKERS.some((marker: string) => (quasi.value.cooked ?? '').includes(marker))))
        findings.push({ file, kind: 'embedded-script-with-expressions', detail: 'embedded script contains template expressions and cannot be checked statically' })
    }
    else if (node.type === 'Literal' && typeof node.value === 'string') {
      check(node.value, 'embedded-string')
    }
  })
  return findings
}

function cssFindings(css: string, file = '<memory>'): CssFinding[] {
  const findings: CssFinding[] = []
  for (const [feature, pattern] of Object.entries(CSS_FEATURES)) {
    const count = [
      ...css.matchAll(pattern),
    ].length
    if (count > 0)
      findings.push({ file, feature, count })
  }
  return findings
}

function selfTest(): void {
  const syntaxCases: Array<[string, boolean]> = [
    ['const a = b?.c', true],
    ['const a = b ?? c', true],
    ['const a = b &&= c', true],
    ['class A { x = 1 }', true],
    ['const a = b.c', false],
    ['const a = import("./x.js")', false],
    ['const a = import.meta.url', false],
  ]
  const apiCases: Array<[string, boolean]> = [
    ['globalThis.x = 1', true],
    ['Object.hasOwn(a, "b")', true],
    ['String(o).replaceAll(a, b)', true],
    ['obj.hasOwnProperty("b")', false],
    ['blob.slice(0, 1).arrayBuffer()', true],
    ['values.toSorted()', true],
    ['promise.text()', false],
  ]
  const cssCases: Array<[string, boolean]> = [
    ['a{inset:0}', true],
    ['a{gap:4px}', true],
    ['a{color:red}', false],
    ['a:has(b){color:red}', true],
  ]

  const failures: string[] = []
  for (const [code, expected] of syntaxCases) {
    if ((syntaxFindings(code).length > 0) !== expected)
      failures.push(`syntax: ${code}`)
  }
  for (const [code, expected] of apiCases) {
    if ((apiFindings(code).length > 0) !== expected)
      failures.push(`api: ${code}`)
  }
  for (const [code, expected] of cssCases) {
    if ((cssFindings(code).length > 0) !== expected)
      failures.push(`css: ${code}`)
  }
  const embeddedBad = 'const worker = `new WebSocket(\"wss://x\"); const value = a?.b`'
  const embeddedGood = 'const worker = `new WebSocket(\"wss://x\"); const value = a.b`'
  if (embeddedFindings(embeddedBad).length === 0)
    failures.push('embedded: optional chaining inside a string was not detected')
  if (embeddedFindings(embeddedGood).length > 0)
    failures.push('embedded: clean worker source was rejected')

  if (failures.length > 0) {
    console.error('self-test FAILED')
    for (const failure of failures)
      console.error(`  ${failure}`)
    process.exit(1)
  }
  console.log(`self-test passed (${syntaxCases.length + apiCases.length + cssCases.length} calibration cases)`)
}

async function readAssets(extension: string): Promise<Asset[]> {
  const names = (await readdir(assetsDir)).filter(name => name.endsWith(extension)).sort()
  return Promise.all(names.map(async name => ({
    name,
    code: await readFile(path.join(assetsDir, name), 'utf8'),
  })))
}

async function checkInjection(): Promise<Finding[]> {
  const html = await readFile(path.resolve(distDir, 'index.html'), 'utf8')
  const scripts = [
    ...html.matchAll(/<script(?![^>]*src=)(?![^>]*type=)[^>]*>([\s\S]*?)<\/script>/g),
  ]
  return scripts.some(match => match[1]!.includes('globalThis'))
    ? []
    : [
        { kind: 'missing-inline-polyfills', detail: 'dist/index.html has no classic inline chrome70 polyfill; module chunks run before the module entry installs it' },
      ]
}

async function loadBudget(): Promise<Budget> {
  try {
    return JSON.parse(await readFile(budgetPath, 'utf8')) as Budget
  }
  catch {
    return { css: {} }
  }
}

async function loadPolyfills(): Promise<Polyfills> {
  try {
    return JSON.parse(await readFile(polyfillsPath, 'utf8')) as Polyfills
  }
  catch {
    return {}
  }
}

async function main(): Promise<void> {
  if (process.argv.includes('--self-test')) {
    selfTest()
    return
  }

  const writeBudget = process.argv.includes('--write')
  const budget = await loadBudget()
  const polyfills = await loadPolyfills()
  const polyfilled = new Set(polyfills.polyfilled ?? [])
  const acceptedApis = new Set(Object.keys(polyfills.accepted ?? {}))
  const [jsFiles, cssFiles, injection] = await Promise.all([
    readAssets('.js'),
    readAssets('.css'),
    checkInjection(),
  ])

  const syntax = jsFiles.flatMap(file => syntaxFindings(file.code, file.name))
  const embedded = jsFiles.flatMap(file => embeddedFindings(file.code, file.name))
  const apis = jsFiles.flatMap(file => apiFindings(file.code, file.name))
  const apiUsage = new Map<string, Usage>()
  for (const finding of apis) {
    const entry = apiUsage.get(finding.detail) ?? {
      count: 0,
      files: new Set<string>(),
    }
    entry.count++
    entry.files.add(finding.file!)
    apiUsage.set(finding.detail, entry)
  }

  const cssUsage = new Map<string, Usage>()
  for (const file of cssFiles) {
    for (const finding of cssFindings(file.code, file.name)) {
      const entry = cssUsage.get(finding.feature) ?? {
        count: 0,
        files: new Set<string>(),
      }
      entry.count += finding.count
      entry.files.add(finding.file)
      cssUsage.set(finding.feature, entry)
    }
  }

  const violations: string[] = []
  for (const finding of syntax)
    violations.push(`syntax: ${finding.file} ${finding.kind} (${finding.detail})`)
  for (const finding of embedded)
    violations.push(`embedded: ${finding.file} ${finding.kind} (${finding.detail})`)
  for (const finding of injection)
    violations.push(`injection: ${finding.kind} (${finding.detail})`)
  for (const api of apiUsage.keys()) {
    if (!polyfilled.has(api) && !acceptedApis.has(api))
      violations.push(`api: ${api} is used but neither polyfilled nor accepted in src/compat/polyfills.json`)
  }

  const cssReport: CssReport[] = []
  for (const [feature, usage] of [
    ...cssUsage.entries(),
  ].sort()) {
    const allowed = budget.css?.[feature]
    if (!allowed) {
      violations.push(`css: ${feature} (${usage.count}) is not in the budget`)
      continue
    }
    cssReport.push({
      feature,
      count: usage.count,
      budget: allowed.budget,
      reason: allowed.reason,
    })
    if (usage.count > allowed.budget)
      violations.push(`css: ${feature} ${usage.count} > budget ${allowed.budget}`)
  }
  for (const [feature, allowed] of Object.entries(budget.css ?? {})) {
    if (!cssUsage.has(feature)) {
      cssReport.push({
        feature,
        count: 0,
        budget: allowed.budget,
        reason: allowed.reason,
        note: 'can lower the budget',
      })
    }
  }

  if (writeBudget) {
    for (const [feature, usage] of cssUsage) {
      if (budget.css?.[feature])
        budget.css[feature]!.budget = usage.count
    }
    await writeFile(budgetPath, `${JSON.stringify(budget, null, 2)}\n`)
  }

  console.log(`chrome 70 compatibility gate (${distDir})`)
  console.log(`  syntax: ${jsFiles.length} scripts, ${syntax.length} violations`)
  console.log(`  embedded: ${embedded.length} violations in worker and worklet strings`)
  console.log(`  apis:   ${apiUsage.size} detected (${[
    ...apiUsage.keys(),
  ].sort().join(', ') || 'none'})`)
  console.log(`  css:    ${cssUsage.size} features`)
  for (const item of cssReport)
    console.log(`    ${item.feature.padEnd(20)} ${String(item.count).padStart(3)} / ${String(item.budget).padStart(3)}  ${item.note ?? ''}`)

  const unusedPolyfills = [...polyfilled].filter(api => !apiUsage.has(api))
  if (unusedPolyfills.length > 0)
    console.log(`  polyfills not detected in this build: ${unusedPolyfills.join(', ')}`)

  if (violations.length > 0) {
    console.error(`\nFAIL: ${violations.length} violation(s)`)
    for (const violation of violations)
      console.error(`  ${violation}`)
    process.exit(1)
  }
  console.log('\nPASS')
}

main().catch((error) => {
  console.error('gate crashed', error)
  process.exit(1)
})
