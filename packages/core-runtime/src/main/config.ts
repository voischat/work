import { Dexie } from 'dexie'
import start_play_wav from '../assets/start_player.wav'
import stop_play_wav from '../assets/stop_player.wav'
import start_record_wav from '../assets/start_record.wav'
import stop_record_wav from '../assets/stop_record.wav'
import opus_lib_wasm from '../assets/opuslibs.wasm'

import { createLogger } from '../log/logger'

const log = createLogger('CFG')

enum WL_ConfigID {
  WL_RES_RING_START_PLAY_ID,
  WL_RES_RING_STOP_PLAY_ID,
  WL_RES_RING_START_RECORD_ID,
  WL_RES_RING_STOP_RECORD_ID,
  WL_RES_DATA_OPUS_WASM_ID,
}

const configItemInfo = [
  {
    id: WL_ConfigID.WL_RES_RING_START_PLAY_ID,
    url: start_play_wav,
    version: 1,
  },
  {
    id: WL_ConfigID.WL_RES_RING_STOP_PLAY_ID,
    url: stop_play_wav,
    version: 1,
  },
  {
    id: WL_ConfigID.WL_RES_RING_START_RECORD_ID,
    url: start_record_wav,
    version: 1,
  },
  {
    id: WL_ConfigID.WL_RES_RING_STOP_RECORD_ID,
    url: stop_record_wav,
    version: 1,
  },
  { id: WL_ConfigID.WL_RES_DATA_OPUS_WASM_ID, url: opus_lib_wasm, version: 1 },
]

interface IConfigData {
  resource_url?: string | null
  resource_data?: Uint8Array
  version: number
  latestTime: number
}

interface IConfigItem {
  id: number
  data: IConfigData
}

class WLConfigDB extends Dexie {
  public configTable!: Dexie.Table<IConfigItem, number>

  constructor() {
    super('WeilaConfigDB')
    this.version(1).stores({
      configTable: 'id',
    })
  }
}

interface SetConfigDataParam {
  id: WL_ConfigID
  url: string
  version: number
}

function validateWasmData(data: ArrayBuffer, url: string): void {
  const bytes = new Uint8Array(data, 0, Math.min(data.byteLength, 4))
  const isWasm = bytes[0] === 0x00 && bytes[1] === 0x61 && bytes[2] === 0x73 && bytes[3] === 0x6d

  if (!isWasm) {
    const magic = Array.from(bytes)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join(' ')

    throw new Error(`获取 WASM 资源失败:${url} 返回的不是 WASM 文件，magic=${magic}`)
  }
}

function validateWavBytes(bytes: Uint8Array, url: string): void {
  const isRiff = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
  const isWave = bytes[8] === 0x57 && bytes[9] === 0x41 && bytes[10] === 0x56 && bytes[11] === 0x45

  if (!isRiff || !isWave) {
    throw new Error(`获取音频资源失败:${url} 返回的不是 WAV 文件`)
  }
}

function bytesToDataUrl(bytes: Uint8Array): string {
  const chunks: string[] = []

  for (let i = 0; i < bytes.length; i += 0x8000) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 0x8000)))
  }

  return `data:audio/wav;base64,${btoa(chunks.join(''))}`
}

function setConfigData(params: SetConfigDataParam[]) {
  for (let param of params) {
    log.info('setConfigData id:%d url:%s', param.id, param.url)

    for (let item of configItemInfo) {
      if (param.id === item.id) {
        item.url = param.url
        item.version = param.version
      }
    }
  }
}

const WLConfig = {
  async loadResource(): Promise<boolean> {
    const db = new WLConfigDB()

    for (let item of configItemInfo) {
      log.info('id:%d url:%s', item.id, item.url)

      const configDataItem: IConfigData = {
        latestTime: new Date().getTime(),
        version: item.version,
      }

      let dbItem: IConfigItem | undefined

      dbItem = await db.configTable.get(item.id)

      if (dbItem) {
        const configItem = dbItem.data

        if (configItem.version >= item.version) {
          continue
        }
      } else {
        dbItem = { id: item.id, data: configDataItem }
      }

      const responseData = await this.fetchUrl(item.url)

      if (item.id === WL_ConfigID.WL_RES_DATA_OPUS_WASM_ID) {
        validateWasmData(responseData, item.url)
        configDataItem.resource_data = new Uint8Array(responseData)
      } else {
        const bytes = new Uint8Array(responseData)

        validateWavBytes(bytes, item.url)
        configDataItem.resource_url = bytesToDataUrl(bytes)
      }

      dbItem.id = item.id
      dbItem.data = configDataItem

      await db.configTable.bulkPut([dbItem], undefined, { allKeys: true })
    }

    return true
  },

  async fetchUrl(url: string): Promise<ArrayBuffer> {
    const response = await fetch(url)
    log.info('获取URL:%s 的数据 HTTP:%d', url, response.status)

    if (!response.ok) {
      throw new Error(`获取资源失败:${url} HTTP ${response.status}`)
    }

    return response.arrayBuffer()
  },

  async getConfigData(id: WL_ConfigID): Promise<IConfigData | undefined> {
    const db = new WLConfigDB()

    try {
      const item = await db.configTable.get(id)

      return item?.data
    } catch (e) {
      log.error('获取配置信息出错:' + e)
      throw e
    }
  },
}

export { WLConfig, WL_ConfigID, setConfigData }

export type { SetConfigDataParam }
