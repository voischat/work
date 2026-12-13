import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import test from 'node:test'
import { auditPureJs, PURE_JS_ALLOWLIST } from './no-js-files.ts'

void test('a new pure JS file fails the audit', () => {
  const { unexpected } = auditPureJs(['packages/core/src/sneaky.js'])

  assert.deepEqual(unexpected, ['packages/core/src/sneaky.js'])
})

void test('a stale allowlist entry fails the audit', () => {
  const { stale } = auditPureJs(['packages/core/src/audio/opus.js'])

  assert.ok(!stale.includes('packages/core/src/audio/opus.js'))
  assert.ok(stale.includes('packages/core-runtime/src/proto/weilapb.js'))
})

void test('every allowlist entry carries a reason', () => {
  for (const [file, reason] of Object.entries(PURE_JS_ALLOWLIST)) assert.ok(reason.length > 0, file)
})

void test('the tracked tree passes the audit', () => {
  const tracked = execSync('git ls-files -- "*.js" "*.mjs" "*.cjs"', { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
  const { unexpected, stale } = auditPureJs(tracked)

  assert.deepEqual(unexpected, [])
  assert.deepEqual(stale, [])
})
