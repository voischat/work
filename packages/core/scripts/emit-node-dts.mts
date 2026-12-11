import { writeFileSync } from 'node:fs'

writeFileSync(new URL('../dist/node.d.mts', import.meta.url), "export * from './sdk'\n")
