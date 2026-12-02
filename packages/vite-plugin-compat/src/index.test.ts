import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { compatPlugin } from './index'

let fixture: string
let polyfills: string

beforeAll(async () => {
  fixture = await mkdtemp(path.join(tmpdir(), 'vite-plugin-compat-'))
  polyfills = path.join(fixture, 'polyfills.ts')
  await writeFile(polyfills, 'export const unused = 1\nglobalThis.examplePolyfill = () => 1\n')
})

afterAll(async () => {
  await rm(fixture, { recursive: true, force: true })
})

describe('compat plugin', () => {
  it('pins the JS and CSS build targets', () => {
    expect(compatPlugin({ target: 'chrome70' }).config()).toEqual({
      build: {
        target: 'chrome70',
        cssTarget: 'chrome70',
      },
    })
  })

  it('allows a separate CSS target', () => {
    expect(
      compatPlugin({ target: 'es2019', cssTarget: 'chrome70' }).config().build?.cssTarget,
    ).toBe('chrome70')
  })

  it('inlines the polyfills as a classic head script', async () => {
    const { html, tags } = await compatPlugin({
      target: 'chrome70',
      polyfills,
    }).transformIndexHtml.handler('<html></html>')
    const [tag] = tags

    expect(html).toBe('<html></html>')
    expect(tag).toMatchObject({ tag: 'script', injectTo: 'head-prepend' })
    expect(tag?.children).toContain('examplePolyfill')
    expect(tag?.children).not.toContain('export')
    expect(tag?.children).not.toContain('toStringTag')
    expect(tag?.attrs?.type).toBeUndefined()
  })

  it('skips injection when no polyfill module is given', async () => {
    const { tags } = await compatPlugin({ target: 'chrome70' }).transformIndexHtml.handler(
      '<html></html>',
    )

    expect(tags).toEqual([])
  })
})
