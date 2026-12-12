import type { TableColumn } from './tableModel'
import { describe, expect, it } from 'vitest'
import { filterRows, pageItems } from './tableModel'

interface Row {
  id: number
  type: number
  dept_id: number
}

const rows: Row[] = [
  { id: 1, type: 0, dept_id: 67 },
  { id: 2, type: 1, dept_id: 68 },
  { id: 3, type: 2, dept_id: 67 },
  { id: 4, type: 255, dept_id: 68 },
]

const columns: TableColumn<Row>[] = [
  {
    key: 'member_types',
    title: 'type',
    filter: {
      options: [],
      predicate: (values, row) => row.type === Number(values[0]),
    },
  },
  {
    key: 'dept_ids',
    title: 'department',
    filter: {
      multiple: true,
      options: [],
      predicate: (values, row) => values.includes(row.dept_id),
    },
  },
  { key: 'name', title: 'name' },
]

describe('filterRows', () => {
  it('returns the same rows when no filter is applied', () => {
    expect(filterRows(rows, columns, {})).toBe(rows)
  })

  it('keeps rows matching a single-select filter', () => {
    expect(filterRows(rows, columns, {
      member_types: [0],
    })).toEqual([rows[0]])
  })

  it('keeps rows matching any value of a multi-select filter', () => {
    expect(filterRows(rows, columns, {
      dept_ids: [67],
    })).toEqual([rows[0], rows[2]])
  })

  it('combines filters from several columns', () => {
    expect(filterRows(rows, columns, {
      member_types: [2],
      dept_ids: [68],
    })).toEqual([])
  })

  it('ignores an empty selection', () => {
    expect(filterRows(rows, columns, { member_types: [] })).toBe(rows)
  })

  it('ignores filters on columns without a filter definition', () => {
    expect(filterRows(rows, columns, {
      name: ['1'],
    })).toBe(rows)
  })
})

describe('pageItems', () => {
  it('renders every page when there are seven or fewer', () => {
    expect(pageItems(1, 1)).toEqual([1])
    expect(pageItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('keeps first and last pages with a window of two around the current page', () => {
    expect(pageItems(1, 12)).toEqual([1, 2, 3, 'ellipsis', 12])
    expect(pageItems(6, 12)).toEqual([
      1,
      'ellipsis',
      4,
      5,
      6,
      7,
      8,
      'ellipsis',
      12,
    ])
    expect(pageItems(12, 12)).toEqual([1, 'ellipsis', 10, 11, 12])
  })

  it('clamps the current page into the page range', () => {
    expect(pageItems(15, 12)).toEqual([1, 'ellipsis', 10, 11, 12])
  })

  it('drops the leading ellipsis when the window touches page two', () => {
    expect(pageItems(3, 8)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 8])
    expect(pageItems(8, 8)).toEqual([1, 'ellipsis', 6, 7, 8])
    expect(pageItems(2, 20)).toEqual([1, 2, 3, 4, 'ellipsis', 20])
  })

  it('keeps the leading ellipsis when only the tail touches the edge', () => {
    expect(pageItems(19, 20)).toEqual([1, 'ellipsis', 17, 18, 19, 20])
  })
})
