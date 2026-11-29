import { describe, expect, it } from 'vitest'
import { array, assert, integer, oneof, property } from 'fast-check'
import { WeilaRingBuffer } from './ring-buffer'

type Operation = { kind: 'push'; data: number[] } | { kind: 'pull'; size: number }

function modelRun(capacity: number, operations: Operation[]): Array<{ pulled: number[] }> {
  const ring = new WeilaRingBuffer(capacity, false)
  const queue: number[] = []
  const pulls: Array<{ pulled: number[] }> = []

  for (const operation of operations) {
    if (operation.kind === 'push') {
      const accepted = operation.data.slice(0, capacity - queue.length)

      expect(ring.push(new Int16Array(operation.data))).toBe(accepted.length)
      queue.push(...accepted)
    } else {
      const out = new Int16Array(operation.size)
      const count = ring.pull(out)
      const expected = queue.splice(0, Math.min(operation.size, queue.length))

      expect(count).toBe(expected.length)
      expect(Array.from(out.slice(0, count))).toEqual(expected)
      pulls.push({ pulled: expected })
    }

    expect(ring.frameAvailable).toBe(queue.length)
  }

  return pulls
}

const push = (data: number[]) => ({ kind: 'push' as const, data })
const pull = (size: number) => ({ kind: 'pull' as const, size })

describe('ring buffer invariants', () => {
  it('keeps FIFO order and capacity for every operation sequence of depth five', () => {
    const operations = [push([1]), push([2, 3]), push([4, 5, 6]), pull(1), pull(2), pull(4)]
    let checked = 0

    for (const a of operations)
      for (const b of operations)
        for (const c of operations)
          for (const d of operations)
            for (const e of operations) {
              modelRun(4, [a, b, c, d, e])
              checked++
            }

    expect(checked).toBe(operations.length ** 5)
  })

  it('matches a reference queue for arbitrary operation sequences', () => {
    assert(
      property(
        array(
          oneof(
            array(integer({ min: -32768, max: 32767 }), { maxLength: 6 }).map(push),
            integer({ min: 0, max: 6 }).map(pull),
          ),
          { maxLength: 40 },
        ),
        (operations) => {
          modelRun(4, operations)
        },
      ),
      { numRuns: 500 },
    )
  })

  it('never reports more frames than capacity or buffer length', () => {
    assert(
      property(
        array(integer({ min: -8, max: 8 }), { maxLength: 20 }),
        array(integer({ min: 0, max: 12 }), { maxLength: 20 }),
        (pushed, pulled) => {
          const ring = new WeilaRingBuffer(6, false)

          for (const value of pushed) {
            ring.push(new Int16Array([value]))
            expect(ring.frameAvailable).toBeLessThanOrEqual(6)
          }

          for (const size of pulled) {
            const available = ring.frameAvailable
            const count = ring.pull(new Int16Array(size))

            expect(count).toBe(Math.min(size, available))
            expect(ring.frameAvailable).toBe(available - count)
          }
        },
      ),
      { numRuns: 200 },
    )
  })
})
