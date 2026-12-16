import { existsSync } from 'node:fs'
import { readFile, rm, writeFile, glob } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createGenerator } from 'unocss'
import unoConfig from '../uno.config.ts'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(scriptDir, '..')

const sourceCssPath = resolve(rootDir, 'src/style.css')
const componentCssPath = resolve(rootDir, 'dist/component.css')
const distCssPath = resolve(rootDir, 'dist/index.css')
const floatingVueCssPath = resolve(rootDir, 'node_modules/floating-vue/dist/style.css')

const [sourceCss, componentCss, floatingVueCss, sourceFiles] = await Promise.all([
  readFile(sourceCssPath, 'utf8'),
  existsSync(componentCssPath) ? readFile(componentCssPath, 'utf8') : Promise.resolve(null),
  readFile(floatingVueCssPath, 'utf8'),
  Array.fromAsync(glob('src/**/*.{vue,ts}', { cwd: rootDir })),
])

if (componentCss === null) process.exit(0)

const uno = await createGenerator(unoConfig)
const sources = await Promise.all(
  sourceFiles.map((file) => readFile(resolve(rootDir, file), 'utf8')),
)
const { css: utilitiesCss } = await uno.generate(sources.join('\n'), { preflights: false })

const iconClasses = Array.from(
  new Set(sources.join('\n').matchAll(/\bi-(?:carbon|ph)-[\w-]+/g)),
  (match) => match[0],
)
const missingIcons = iconClasses.filter(
  (cls) => !utilitiesCss.includes(cls.replace('[', '\\[').replace(']', '\\]')),
)
if (missingIcons.length > 0) {
  throw new Error(
    `dist/index.css is missing icon rules for: ${missingIcons.join(', ')}. ` +
      'Check that the icon collection is installed and presetIcons is enabled in uno.config.ts.',
  )
}

await writeFile(
  distCssPath,
  [sourceCss, utilitiesCss, componentCss, floatingVueCss].filter(Boolean).join('\n'),
)
await rm(componentCssPath)
