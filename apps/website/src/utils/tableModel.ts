export type TableFilterValue = string | number

export type TableKey = string | number

interface TableFilterOption {
  label: string
  value: TableFilterValue
}

interface TableColumnFilter<Row> {
  multiple?: boolean
  options: TableFilterOption[]
  predicate: (values: TableFilterValue[], row: Row) => boolean
}

export interface TableColumn<Row> {
  key: string
  title: string
  width?: number
  fixedRight?: boolean
  filter?: TableColumnFilter<Row>
  mobileHide?: boolean
}

export type TableFilters = Record<string, TableFilterValue[]>

type TablePageItem = number | 'ellipsis'

export function pageItems(current: number, count: number): TablePageItem[] {
  if (count <= 7)
    return Array.from({ length: count }, (_, index) => index + 1)

  const active = Math.min(Math.max(1, current), count)
  const items: TablePageItem[] = [1]
  const start = Math.max(2, active - 2)
  const end = Math.min(count - 1, active + 2)

  if (start > 2)
    items.push('ellipsis')

  for (let page = start; page <= end; page++)
    items.push(page)

  if (end < count - 1)
    items.push('ellipsis')

  items.push(count)
  return items
}

export function filterRows<Row>(
  rows: Row[],
  columns: TableColumn<Row>[],
  filters: TableFilters,
): Row[] {
  const active = columns.flatMap((column) => {
    const values = filters[column.key]
    return column.filter && values?.length
      ? [
          { predicate: column.filter.predicate, values },
        ]
      : []
  })

  if (!active.length)
    return rows

  return rows.filter(row => active.every(({ predicate, values }) => predicate(values, row)))
}
