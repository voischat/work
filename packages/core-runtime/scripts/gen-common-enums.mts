import process from 'node:process'

type WL_ProtoJson =
  | WL_ProtoJson[]
  | boolean
  | null
  | number
  | string
  | { [key: string]: WL_ProtoJson }

type WL_CommonEnumEntry = [name: string, values: Record<string, number>]

const STDIN_ENCODING = 'utf8'

function isRecord(value: WL_ProtoJson): value is { [key: string]: WL_ProtoJson } {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNumber(value: WL_ProtoJson): value is number {
  return typeof value === 'number'
}

function isEnumDef(value: WL_ProtoJson): value is { values: Record<string, number> } {
  if (!isRecord(value) || !isRecord(value.values)) return false

  return Object.values(value.values).every(isNumber)
}

function nestedTable(value: WL_ProtoJson, label: string): { [key: string]: WL_ProtoJson } {
  if (!isRecord(value)) throw new Error(`pbjs json: ${label} is not an object`)

  if (!isRecord(value.nested)) throw new Error(`pbjs json: ${label} carries no nested table`)

  return value.nested
}

function readCommonEnumEntries(root: WL_ProtoJson): WL_CommonEnumEntry[] {
  const wlTable = nestedTable(nestedTable(root, 'root').WL ?? null, 'WL')
  const commonTable = nestedTable(wlTable.Common ?? null, 'WL.Common')
  const entries: WL_CommonEnumEntry[] = []

  for (const [name, def] of Object.entries(commonTable)) {
    if (isEnumDef(def)) entries.push([name, def.values])
  }

  if (entries.length === 0) throw new Error('pbjs json: WL.Common carries no enums')

  return entries
}

function memberKey(name: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : JSON.stringify(name)
}

function renderCommonEnums(entries: WL_CommonEnumEntry[]): string {
  const lines: string[] = ['export const WL = {', '  Common: {']

  for (const [enumName, values] of entries) {
    lines.push(`    ${memberKey(enumName)}: {`)

    for (const [valueName, value] of Object.entries(values))
      lines.push(`      ${memberKey(valueName)}: ${value},`)

    lines.push('    },')
  }

  lines.push('  },', '}', '')

  return lines.join('\n')
}

function readStdin(): Promise<string> {
  return new Promise((resolve, reject) => {
    let text = ''

    process.stdin.setEncoding(STDIN_ENCODING)

    process.stdin.on('data', (chunk: string) => {
      text += chunk
    })

    process.stdin.on('end', () => resolve(text))

    process.stdin.on('error', (error: Error) => reject(error))
  })
}

try {
  const root: WL_ProtoJson = JSON.parse(await readStdin())

  process.stdout.write(renderCommonEnums(readCommonEnumEntries(root)))
} catch (error) {
  console.error('gen-common-enums:', error instanceof Error ? error.message : error)
  process.exitCode = 1
}
