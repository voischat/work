import type { TableColumn, TableFilters, TableFilterValue } from './tableModel'
import { describe, expect, it } from 'vitest'
import { filterRows, pageItems } from './tableModel'

interface Row {
  id: number
  value: number
}

const rows: Row[] = Array.from({ length: 8 }, (_, index) => ({ id: index + 1, value: index }))

const columns: TableColumn<Row>[] = [
  {
    key: 'even',
    title: 'even',
    filter: {
      options: [],
      predicate: (values, row) => row.value % 2 === Number(values[0]),
    },
  },
  {
    key: 'above',
    title: 'above',
    filter: {
      options: [],
      predicate: (values, row) => row.value > Number(values[0]),
    },
  },
]

function referenceFilter(filters: TableFilters): Row[] {
  const even = filters.even ?? []
  const above = filters.above ?? []

  return rows.filter(row =>
    (even.length === 0 || row.value % 2 === Number(even[0]))
    && (above.length === 0 || row.value > Number(above[0])),
  )
}

describe('filterRows invariants', () => {
  it('returns exactly the rows every active predicate accepts, in order', () => {
    for (const even of [
      [],
      [0],
      [1],
    ] as TableFilterValue[][]) {
      for (const above of [
        [],
        [0],
        [2],
        [4],
        [5],
      ] as TableFilterValue[][]) {
        const filters = { even, above }
        const result = filterRows(rows, columns, filters)

        expect(result, JSON.stringify(filters)).toEqual(referenceFilter(filters))
      }
    }
  })

  it('returns the input untouched when no filter is active', () => {
    for (const even of [
      [],
      [0],
    ] as TableFilterValue[][]) {
      for (const above of [
        [],
        [2],
      ] as TableFilterValue[][]) {
        const empty = even.length === 0 && above.length === 0
        const result = filterRows(rows, columns, { even, above })

        expect(result === rows, JSON.stringify({ even, above })).toBe(empty)
      }
    }
  })
})

describe('pageItems invariants', () => {
  it('keeps every generated page list ordered, unique and bounded', () => {
    for (let count = 1; count <= 40; count++) {
      for (let current = -2; current <= count + 3; current++) {
        const items = pageItems(current, count)
        const pages = items.filter((item): item is number => typeof item === 'number')
        const label = `current=${current} count=${count}`

        expect(items[0], label).toBe(1)
        expect(items.at(-1), label).toBe(count)
        expect(pages, label).toContain(Math.min(Math.max(1, current), count))
        expect(new Set(pages).size, label).toBe(pages.length)
        expect(pages.toSorted((left, right) => left - right), label).toEqual(pages)
        expect(items.length, label).toBeLessThanOrEqual(9)

        for (let index = 1; index < items.length; index++)
          expect(items[index] === 'ellipsis' && items[index - 1] === 'ellipsis', label).toBe(false)
      }
    }
  })

  it('lists every page when the count fits on one strip', () => {
    for (let count = 1; count <= 7; count++)
      expect(pageItems(count + 3, count)).toEqual(Array.from({ length: count }, (_, index) => index + 1))
  })
})
