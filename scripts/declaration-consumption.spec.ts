import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'
import test from 'node:test'

const ROOT = resolve(import.meta.dirname, '..')
const NODE264 = join(process.env.HOME ?? '', '.local/share/mise/installs/node/26.4.0/bin')
const TSC = join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc')
const SCRATCH = join(ROOT, 'node_modules', '.cache', 'declaration-consumption')

interface ConsumerCase {
  packageDir: string
  packageName: string
  entry: string
  snippet: string
  mustContain: Array<[file: string, needle: string]>
}

const CONSUMERS: ConsumerCase[] = [
  {
    packageDir: 'packages/core',
    packageName: '@vois/weila-sdk-core',
    entry: 'dist/sdk.d.ts',
    snippet: `
      import { createWeilaCore, type WeilaCore } from '@vois/weila-sdk-core'

      const core: WeilaCore = createWeilaCore()
      const session = core.weila_getSessions()[0]
      const name: string | undefined = session?.sessionName
      const token: Promise<string> = core.weila_get_token()
      const typed: Promise<boolean> = core.weila_sendTextMsg('1', 17, 'hello')

      void name
      void token
      void typed
    `,
    mustContain: [
      ['dist/sdk.d.ts', "from './runtime/main/core'"],
      ['dist/runtime/main/core.d.ts', 'weila_login: (account: string'],
    ],
  },
  {
    packageDir: 'packages/core-node',
    packageName: '@vois/weila-sdk-node',
    entry: 'dist/node.d.mts',
    snippet: `
      import { createNodeCoreHost, type WL_NodeHost } from '@vois/weila-sdk-node'

      const host: Promise<WL_NodeHost> = createNodeCoreHost({ appId: 'a', appKey: 'b' })
      const count: Promise<number> = host.then((value) => value.events.length)

      void count
    `,
    mustContain: [
      ['dist/node.d.mts', 'createNodeCoreHost'],
      ['dist/node-host.d.ts', 'createNodeCoreHost(options'],
    ],
  },
]

function isPackageManifest(value: unknown): value is { name: string; version: string } {
  return typeof value === 'object' && value !== null && 'name' in value && 'version' in value
}

function packAndUnpack(
  packageDir: string,
  packageName: string,
  entry: string,
  work: string,
): string {
  execFileSync('pnpm', ['--filter', packageName, 'pack', '--pack-destination', work], {
    cwd: ROOT,
    stdio: 'pipe',
  })

  const manifest: unknown = JSON.parse(readFileSync(join(ROOT, packageDir, 'package.json'), 'utf8'))

  assert.ok(isPackageManifest(manifest), 'package.json must carry name and version')

  const tarball = join(
    work,
    `${packageName.replace('@', '').replace('/', '-')}-${manifest.version}.tgz`,
  )

  assert.ok(existsSync(tarball), `expected packed tarball at ${tarball}`)

  const unpacked = join(work, packageName.replace('@', '').replace('/', '-'))

  rmSync(unpacked, { recursive: true, force: true })
  mkdirSync(unpacked, { recursive: true })
  execFileSync('tar', ['-xzf', tarball, '-C', unpacked])
  const extracted = join(unpacked, 'package', entry)

  if (!existsSync(extracted))
    throw new Error(
      `extraction missing ${extracted}; tarball bytes: ${readFileSync(tarball).length}`,
    )

  return unpacked
}

void test('packed declarations are self-contained and fully typed for external consumers', () => {
  execFileSync('rm', ['-rf', SCRATCH])

  for (const consumer of CONSUMERS) {
    const distEntry = join(ROOT, consumer.packageDir, consumer.entry)

    assert.ok(existsSync(distEntry), `missing ${distEntry}; run the package build first`)

    const unpacked = packAndUnpack(
      consumer.packageDir,
      consumer.packageName,
      consumer.entry,
      SCRATCH,
    )

    for (const [file, needle] of consumer.mustContain) {
      const content = readFileSync(join(unpacked, 'package', file), 'utf8')

      assert.ok(content.includes(needle), `${file} must contain ${needle}`)
      assert.ok(
        !content.includes('@vois/weila-sdk-runtime'),
        `${file} must not reference the private runtime`,
      )
    }

    const consumerDir = join(unpacked, 'consumer')

    mkdirSync(consumerDir, { recursive: true })
    writeFileSync(join(consumerDir, 'consumer.ts'), consumer.snippet)
    writeFileSync(
      join(consumerDir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          strict: true,
          noEmit: true,
          module: 'preserve',
          moduleResolution: 'bundler',
          target: 'esnext',
          lib: ['esnext', 'dom'],
          skipLibCheck: true,
          types: [],
          paths: {
            [consumer.packageName]: [`../package/${consumer.entry}`],
          },
        },
        include: ['*.ts'],
      }),
    )

    const tsc = spawnSync(process.execPath, [TSC, '-p', join(consumerDir, 'tsconfig.json')], {
      cwd: consumerDir,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${NODE264}:${process.env.PATH ?? ''}` },
    })

    assert.equal(
      tsc.status,
      0,
      `tsc failed for ${consumer.packageName}:\n${tsc.stdout}\n${tsc.stderr}`,
    )
  }
})
