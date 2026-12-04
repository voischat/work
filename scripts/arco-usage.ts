import { readdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'

interface CompilerSfc {
  parse: (
    source: string,
    options: { filename: string },
  ) => { descriptor: { template?: { ast?: AstNode } } }
}

const require = createRequire(resolve(import.meta.dirname, '../apps/website/package.json'))
const sfc: CompilerSfc = require('vue/compiler-sfc')
const { parse } = sfc

interface AstNode {
  type: number
  tag?: string
  children?: AstNode[]
}

const root = resolve(import.meta.dirname, '../apps/website/src')

function walk(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, out)
    else if (/\.(vue|ts|css|less|pcss)$/.test(name)) out.push(path)
  }
  return out
}

const tags = new Map<string, { count: number; files: Set<string> }>()
const imports: string[] = []
const selectors: string[] = []

function visit(node: AstNode | undefined, file: string) {
  if (!node) return
  if (node.type === 1 && node.tag?.startsWith('a-')) {
    const entry = tags.get(node.tag) ?? { count: 0, files: new Set<string>() }
    entry.count++
    entry.files.add(file)
    tags.set(node.tag, entry)
  }
  for (const child of node.children ?? []) visit(child, file)
}

for (const file of walk(root)) {
  const source = readFileSync(file, 'utf8')
  const name = relative(root, file)
  if (source.includes('@arco-design')) imports.push(name)
  if (source.includes('.arco-')) selectors.push(name)
  if (!name.endsWith('.vue')) continue
  const { descriptor } = parse(source, { filename: file })
  visit(descriptor.template?.ast, name)
}

const totalTags = [...tags.values()].reduce((sum, entry) => sum + entry.count, 0)
const rows = [...tags.entries()].toSorted((a, b) => b[1].count - a[1].count)

console.log('Arco usage')
console.log(
  `tags ${totalTags}, types ${rows.length}, import files ${imports.length}, selector files ${selectors.length}`,
)
for (const [tag, entry] of rows)
  console.log(
    `  ${tag.padEnd(24)} ${String(entry.count).padStart(4)} uses, ${entry.files.size} files`,
  )
if (imports.length) console.log(`imports\n${imports.map((file) => `  ${file}`).join('\n')}`)
if (selectors.length) console.log(`selectors\n${selectors.map((file) => `  ${file}`).join('\n')}`)

if (
  process.argv.includes('--gate') &&
  (totalTags > 0 || imports.length > 0 || selectors.length > 0)
) {
  console.error('Arco usage remains')
  process.exit(1)
}
