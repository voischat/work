import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { rspack } from '@rspack/core'
import rspackConfig from '../rspack.config.mts'

const PACKAGE_ROOT = join(import.meta.dirname, '..')
const INT64_OVER_2_POW_53 = '9007199254740993'

const PROBE_ENTRY = `
const protobuf = require('protobufjs/light.js')
const LongBundled = require('long')
const root = protobuf.Root.fromJSON({ nested: { T: { fields: { v: { type: 'int64', id: 1 } } } } })
const T = root.lookupType('T')
const decoded = T.decode(T.encode(T.fromObject({ v: '${INT64_OVER_2_POW_53}' })).finish())
console.log(JSON.stringify({
  utilLongSet: protobuf.util.Long !== null && protobuf.util.Long !== undefined,
  utilLongIsBundledClass: protobuf.util.Long === LongBundled,
  decodedValue: decoded.v === null || decoded.v === undefined ? 'null' : decoded.v.toString(),
  decodedIsLongInstance: decoded.v instanceof LongBundled,
}))
`

type ProbeJson = boolean | number | string | null | ProbeJson[] | { [key: string]: ProbeJson }

interface ProbeResult {
  utilLongSet: boolean
  utilLongIsBundledClass: boolean
  decodedValue: string
  decodedIsLongInstance: boolean
}

function isRecord(value: ProbeJson): value is { [key: string]: ProbeJson } {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isProbeResult(value: ProbeJson): value is ProbeResult {
  if (!isRecord(value)) return false

  return (
    typeof value.utilLongSet === 'boolean' &&
    typeof value.utilLongIsBundledClass === 'boolean' &&
    typeof value.decodedValue === 'string' &&
    typeof value.decodedIsLongInstance === 'boolean'
  )
}

function bundleWithConfiguredAlias(dir: string): Promise<string> {
  const outputPath = join(dir, 'bundle.cjs')

  return new Promise<string>((resolve, reject) => {
    rspack(
      {
        mode: 'production',
        target: 'node',
        context: dir,
        entry: './entry.cjs',
        output: { path: dir, filename: 'bundle.cjs', library: { type: 'commonjs2' } },
        resolve: {
          alias: { long: rspackConfig.resolve.alias.long },
          modules: [join(PACKAGE_ROOT, 'node_modules')],
        },
      },
      (error, stats) => {
        if (error) {
          reject(error)

          return
        }

        if (stats?.hasErrors()) {
          reject(new Error(stats.toString({ errors: true })))

          return
        }

        resolve(outputPath)
      },
    )
  })
}

void test('the configured long alias keeps protobufjs int64 exact on one shared class', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'long-alias-'))

  try {
    writeFileSync(join(dir, 'entry.cjs'), PROBE_ENTRY)

    const outputPath = await bundleWithConfiguredAlias(dir)
    const stdout = execFileSync(process.execPath, [outputPath], { encoding: 'utf8' })
    const parsed: ProbeJson = JSON.parse(stdout.trim())

    if (!isProbeResult(parsed)) {
      assert.fail(`probe output did not match the expected shape: ${stdout}`)
    }

    assert.equal(parsed.utilLongSet, true, 'protobufjs util.Long must be wired, not null')
    assert.equal(
      parsed.utilLongIsBundledClass,
      true,
      'protobufjs and app code must share one Long class',
    )
    assert.equal(
      parsed.decodedValue,
      INT64_OVER_2_POW_53,
      'an int64 above 2^53 must round-trip exactly (9007199254740992 means util.Long was null)',
    )
    assert.equal(parsed.decodedIsLongInstance, true, 'decoded int64 fields must be Long instances')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

void test('the shipped alias points at the UMD build, not the ESM module', () => {
  assert.equal(
    rspackConfig.resolve.alias.long.split(/[\\/]/).at(-2),
    'umd',
    'the alias must target the UMD entry so protobufjs requires see the class',
  )
})
