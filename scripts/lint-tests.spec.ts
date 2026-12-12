import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(new URL('./lint-tests.ts', import.meta.url))

function writeFixture(root: string, path: string): void {
  const file = join(root, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, '')
}

function run(root: string) {
  return spawnSync(process.execPath, [SCRIPT, root], { encoding: 'utf8' })
}

void test('accepts classified product tests and rejects the rest', () => {
  const root = mkdtempSync(join(tmpdir(), 'weila-test-names-'))

  try {
    writeFixture(root, 'packages/core/src/main/session.behavior.spec.ts')
    writeFixture(root, 'packages/core/src/main/session.property.spec.ts')
    writeFixture(root, 'packages/core-runtime/src/main/session.behavior.spec.ts')
    writeFixture(root, 'packages/ui/src/i18n.behavior.spec.ts')
    writeFixture(root, 'apps/website/src/utils/tableModel.property.test.ts')

    const accepted = run(root)

    assert.equal(accepted.status, 0, accepted.stderr)
    assert.match(accepted.stdout, /5 product tests/)

    writeFixture(root, 'packages/core/src/main/session.spec.ts')
    writeFixture(root, 'apps/website/src/utils/tableModel.test.ts')

    const rejected = run(root)

    assert.equal(rejected.status, 1)
    assert.match(rejected.stderr, /session\.spec\.ts: name the tier/)
    assert.match(rejected.stderr, /tableModel\.test\.ts: name the tier/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
