import {
  cpSync,
  existsSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

const packageDir = resolve(process.argv[2] ?? '.')

const RUNTIME_SPECIFIER = /['"]@vois\/weila-sdk-runtime\/([^'"]+)['"]/g

function listDtsFiles(dir: string): string[] {
  const out: string[] = []

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)

    if (entry.isDirectory()) out.push(...listDtsFiles(full))
    else if (entry.name.endsWith('.d.ts') || entry.name.endsWith('.d.mts')) out.push(full)
  }

  return out
}

const distDir = join(packageDir, 'dist')

if (!existsSync(distDir)) {
  throw new Error(`missing ${distDir}; build the package first`)
}

const runtimeDist = resolve(packageDir, '../core-runtime/dist')

if (!existsSync(runtimeDist)) {
  throw new Error(`missing ${runtimeDist}; run build:declarations in packages/core-runtime first`)
}

const vendoredDir = join(distDir, 'runtime')

rmSync(vendoredDir, { recursive: true, force: true })
cpSync(runtimeDist, vendoredDir, { recursive: true })

let rewritten = 0

for (const file of listDtsFiles(distDir)) {
  if (file.startsWith(vendoredDir)) continue

  const source = readFileSync(file, 'utf8')

  if (!source.includes('@vois/weila-sdk-runtime')) continue

  const fileDir = dirname(file)

  const rewrittenSource = source.replace(RUNTIME_SPECIFIER, (_match, subpath: string) => {
    rewritten += 1

    const prefix = relative(fileDir, vendoredDir).split('\\').join('/')

    return `'${prefix.startsWith('.') ? prefix : `./${prefix}`}/${subpath}'`
  })

  writeFileSync(file, rewrittenSource)
}

let vendoredFiles = 0

for (const file of listDtsFiles(vendoredDir)) {
  vendoredFiles += 1
  void statSync(file)
}

console.log(
  `vendored ${vendoredFiles} runtime declaration files; rewrote ${rewritten} import specifiers`,
)
