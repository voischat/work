import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import * as acorn from 'acorn'

const here = import.meta.dirname
const appDir = path.resolve(here, '..')
const distDir = process.env.WEILA_COMPAT_DIST || path.resolve(appDir, 'dist')
const assetsDir = path.resolve(distDir, 'assets')
const budgetPath = path.resolve(here, 'chrome70-budget.json')

const MEMBER_APIS = {
  fromEntries: 'Object.fromEntries',
  hasOwn: 'Object.hasOwn',
  allSettled: 'Promise.allSettled',
  replaceAll: 'String.prototype.replaceAll',
  matchAll: 'String.prototype.matchAll',
  getAnimations: 'Element.getAnimations',
  replaceChildren: 'Element.replaceChildren',
  randomUUID: 'crypto.randomUUID',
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

const CSS_FEATURES = {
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
  'prefers-color-scheme': /prefers-color-scheme/g,
}

function walk(node, visit) {
  const stack = [node]
  while (stack.length > 0) {
    const current = stack.pop()
    if (!current || typeof current !== 'object')
      continue
    if (typeof current.type === 'string' && visit(current) === false)
      continue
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

export function syntaxFindings(code, file = '<memory>') {
  let ast
  try {
    ast = acorn.parse(code, { ecmaVersion: 2020, sourceType: 'module' })
  }
  catch (error) {
    return [
      { file, kind: 'parse-error', detail: error.message },
    ]
  }

  const findings = []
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

export function apiFindings(code, file = '<memory>') {
  let ast
  try {
    ast = acorn.parse(code, { ecmaVersion: 2020, sourceType: 'module' })
  }
  catch {
    return []
  }

  const detected = new Set()
  walk(ast, (node) => {
    if (node.type === 'Identifier' && GLOBAL_APIS.includes(node.name)) {
      detected.add(node.name)
    }
    else if (node.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier') {
      const name = node.property.name
      if (Object.hasOwn(MEMBER_APIS, name))
        detected.add(MEMBER_APIS[name])
    }
  })
  return [...detected].map(api => ({ file, kind: 'missing-api', detail: api }))
}

export function cssFindings(css, file = '<memory>') {
  const findings = []
  for (const [feature, pattern] of Object.entries(CSS_FEATURES)) {
    const count = [
      ...css.matchAll(pattern),
    ].length
    if (count > 0)
      findings.push({ file, feature, count })
  }
  return findings
}

function selfTest() {
  const syntaxCases = [
    ['const a = b?.c', true],
    ['const a = b ?? c', true],
    ['const a = b &&= c', true],
    ['class A { x = 1 }', true],
    ['const a = b.c', false],
    ['const a = import("./x.js")', false],
    ['const a = import.meta.url', false],
  ]
  const apiCases = [
    ['globalThis.x = 1', true],
    ['Object.hasOwn(a, "b")', true],
    ['String(o).replaceAll(a, b)', true],
    ['obj.hasOwnProperty("b")', false],
  ]
  const cssCases = [
    ['a{inset:0}', true],
    ['a{gap:4px}', true],
    ['a{color:red}', false],
  ]

  const failures = []
  for (const [code, expected] of syntaxCases) {
    const found = syntaxFindings(code).length > 0
    if (found !== expected)
      failures.push(`syntax: ${code} expected ${expected ? 'rejected' : 'accepted'}`)
  }
  for (const [code, expected] of apiCases) {
    const found = apiFindings(code).length > 0
    if (found !== expected)
      failures.push(`api: ${code} expected ${expected ? 'detected' : 'ignored'}`)
  }
  for (const [code, expected] of cssCases) {
    const found = cssFindings(code).length > 0
    if (found !== expected)
      failures.push(`css: ${code} expected ${expected ? 'detected' : 'ignored'}`)
  }

  if (failures.length > 0) {
    console.error('self-test FAILED')
    for (const failure of failures)
      console.error(`  ${failure}`)
    process.exit(1)
  }
  console.log(`self-test passed (${syntaxCases.length + apiCases.length + cssCases.length} calibration cases)`)
}

async function readJsFiles() {
  const names = (await readdir(assetsDir)).filter(name => name.endsWith('.js')).sort()
  return Promise.all(names.map(async name => ({
    name,
    code: await readFile(path.join(assetsDir, name), 'utf8'),
  })))
}

async function readCssFiles() {
  const names = (await readdir(assetsDir)).filter(name => name.endsWith('.css')).sort()
  return Promise.all(names.map(async name => ({
    name,
    code: await readFile(path.join(assetsDir, name), 'utf8'),
  })))
}

async function checkInjection() {
  const html = await readFile(path.resolve(distDir, 'index.html'), 'utf8')
  const scripts = [
    ...html.matchAll(/<script(?![^>]*src=)(?![^>]*type=)[^>]*>([\s\S]*?)<\/script>/g),
  ]
  const inline = scripts.find(match => match[1].includes('globalThis'))
  const findings = []
  if (!inline)
    findings.push({ kind: 'missing-inline-polyfills', detail: 'dist/index.html has no classic inline chrome70 polyfill; module chunks run before the module entry installs it' })
  return findings
}

async function loadBudget() {
  try {
    return JSON.parse(await readFile(budgetPath, 'utf8'))
  }
  catch {
    return {
      apis: { polyfilled: [], accepted: {} },
      css: {},
    }
  }
}

async function main() {
  if (process.argv.includes('--self-test')) {
    selfTest()
    return
  }

  const writeBudget = process.argv.includes('--write')
  const budget = await loadBudget()
  const polyfilled = new Set(budget.apis?.polyfilled ?? [])
  const acceptedApis = new Set(Object.keys(budget.apis?.accepted ?? {}))
  const [jsFiles, cssFiles, injection] = await Promise.all([
    readJsFiles(),
    readCssFiles(),
    checkInjection(),
  ])

  const syntax = jsFiles.flatMap(file => syntaxFindings(file.code, file.name))
  const apis = jsFiles.flatMap(file => apiFindings(file.code, file.name))
  const apiUsage = new Map()
  for (const finding of apis) {
    const entry = apiUsage.get(finding.detail) ?? {
      count: 0,
      files: new Set(),
    }
    entry.count++
    entry.files.add(finding.file)
    apiUsage.set(finding.detail, entry)
  }

  const cssUsage = new Map()
  for (const file of cssFiles) {
    for (const finding of cssFindings(file.code, file.name)) {
      const entry = cssUsage.get(finding.feature) ?? {
        count: 0,
        files: new Set(),
      }
      entry.count += finding.count
      entry.files.add(finding.file)
      cssUsage.set(finding.feature, entry)
    }
  }

  const violations = []
  for (const finding of syntax)
    violations.push(`syntax: ${finding.file} ${finding.kind} (${finding.detail})`)
  for (const finding of injection)
    violations.push(`injection: ${finding.kind} (${finding.detail})`)

  const unknownApis = [
    ...apiUsage.keys(),
  ].filter(api => !polyfilled.has(api) && !acceptedApis.has(api))
  for (const api of unknownApis)
    violations.push(`api: ${api} is used but neither polyfilled nor accepted in chrome70-budget.json`)

  const cssReport = []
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
  for (const feature of Object.keys(budget.css ?? {})) {
    if (!cssUsage.has(feature)) {
      cssReport.push({
        feature,
        count: 0,
        budget: budget.css[feature].budget,
        reason: budget.css[feature].reason,
        note: 'can lower the budget',
      })
    }
  }

  if (writeBudget) {
    for (const [feature, usage] of cssUsage) {
      if (budget.css?.[feature])
        budget.css[feature].budget = usage.count
    }
    await writeFile(budgetPath, `${JSON.stringify(budget, null, 2)}\n`)
  }

  console.log(`chrome 70 compatibility gate (${distDir})`)
  console.log(`  syntax: ${jsFiles.length} scripts, ${syntax.length} violations`)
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
