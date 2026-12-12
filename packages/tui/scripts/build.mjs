import { chmod, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { transformFileAsync } from '@babel/core'

const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const sourceDir = join(packageRoot, 'src')
const outDir = join(packageRoot, 'dist')

const babelOptions = {
  babelrc: false,
  browserslistConfigFile: false,
  configFile: false,
  sourceType: 'module',
  presets: [
    ['babel-preset-solid', { moduleName: '@opentui/solid', generate: 'universal' }],
    ['@babel/preset-typescript', {}],
  ],
}

async function collectSources(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = []

  for (const entry of entries) {
    const path = join(directory, entry.name)

    if (entry.isDirectory()) files.push(...(await collectSources(path)))
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(path)
  }

  return files
}

const sources = await collectSources(sourceDir)

await rm(outDir, { recursive: true, force: true })

function resolveRelativeSpecifiers(code) {
  return code.replaceAll(/(from\s+['"])(\.\.?\/[^'"]+)(['"])/g, (match, head, specifier, tail) => {
    if (/\.(js|json|mjs|cjs)$/.test(specifier)) return match

    return `${head}${specifier}.js${tail}`
  })
}

for (const source of sources) {
  const compiled = await transformFileAsync(source, babelOptions)

  if (!compiled?.code) throw new Error(`babel produced no output for ${source}`)

  const outputPath = join(outDir, relative(sourceDir, source).replace(/\.tsx?$/, '.js'))
  const banner = outputPath === join(outDir, 'main.js') ? '#!/usr/bin/env node\n' : ''

  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, banner + resolveRelativeSpecifiers(compiled.code))

  if (banner) await chmod(outputPath, 0o755)
}

process.stdout.write(`built ${sources.length} files into dist\n`)
