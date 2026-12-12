import AES from 'crypto-js/aes.js'
import encBase64 from 'crypto-js/enc-base64.js'
import encHex from 'crypto-js/enc-hex.js'
import encUtf8 from 'crypto-js/enc-utf8.js'
import modeEcb from 'crypto-js/mode-ecb.js'
import padZeroPadding from 'crypto-js/pad-zeropadding.js'
import type { lib } from 'crypto-js'
import {
  getStringFromBase64,
  hexStr2Uint8Array,
  uint8Array2HexStr,
  uint8Array2Utf8Str,
} from './pb-utils'
import { WL_IDbFileData, WL_IDbLocationShared, WL_IDbMsgDataType } from '../database/db-data'
import type { WL_MsgContent } from '../database/db-data'
import { createMediaMsgContent } from '../main/msg-content'

interface ParsedTextMsgData {
  msgType: WL_IDbMsgDataType
  textData?: string
  location?: WL_IDbLocationShared
  fileInfo?: WL_IDbFileData
  command?: string
}

type EncodeTextMsgPayload =
  | {
      dataType:
        | WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE
        | WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE
      data: string
    }
  | {
      dataType:
        | WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE
        | WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE
      data: WL_IDbFileData
    }
  | {
      dataType: WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE
      data: WL_IDbLocationShared
    }
  | {
      dataType: WL_IDbMsgDataType.WL_DB_MSG_DATA_COMMAND_TYPE
      data?: undefined
    }

function ensureFileInfo(dbMsgData: ParsedTextMsgData): WL_IDbFileData {
  if (!dbMsgData.fileInfo) {
    dbMsgData.fileInfo = { fileSize: 0 }
  }

  return dbMsgData.fileInfo
}

function decodeParam(value: string): string {
  if (!/%[0-9a-f]{2}/i.test(value)) {
    return value
  }

  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function toMsgContent(parsed: ParsedTextMsgData): WL_MsgContent | undefined {
  switch (parsed.msgType) {
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE:
      return parsed.textData === undefined
        ? undefined
        : { msgType: parsed.msgType, textData: parsed.textData }
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE:
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE:
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE:
      return parsed.fileInfo === undefined
        ? undefined
        : createMediaMsgContent(parsed.msgType, parsed.fileInfo)
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE:
      return parsed.location === undefined
        ? undefined
        : { msgType: parsed.msgType, location: parsed.location }
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_COMMAND_TYPE:
      return parsed.command === undefined
        ? undefined
        : { msgType: parsed.msgType, command: parsed.command }
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_UNKNOWN_TYPE:
      return { msgType: parsed.msgType }
    default:
      return undefined
  }
}

const TextMsgDataParser = {
  BASE_FILE_TYPE_URL: 'https://weilaavatar.oss-cn-shenzhen.aliyuncs.com/file/',
  FILE_TYPE_DOC: 'DOC.png',
  FILE_TYPE_HTML: 'HTML.png',
  FILE_TYPE_MP3: 'MP3.png',
  FILE_TYPE_PDF: 'PDF.png',
  FILE_TYPE_PPT: 'PPT.png',
  FILE_TYPE_RAR: 'RAR.png',
  FILE_TYPE_RAW: 'RAW.png',
  FILE_TYPE_TXT: 'TXT.png',
  FILE_TYPE_XLS: 'XLS.png',
  FILE_TYPE_ZIP: 'ZIP.png',
  FILE_TYPE_WAV: 'WAV.png',
  FILE_TYPE_VIDEO: 'video.jpg',
  FILE_TYPE_UNKOWN: 'UNKOWN.png',

  EXTEND_START_FLAG: '&$#@~^@[{:',
  EXTEND_END_FLAG: ':}]&$~@#@',
  EXTEND_MSG_PATTERN: /&\$#@~\^@\[{:(.*):}\]&\$~@#@/,
  CMD_MSG_PATTERN: /\*&\^@~\^\(\[{:(.*):}\]\)\^\*#@#@/,
  SERVICE_TYPE_KEY: 'serviceType',
  SERVICE_TYPE_LOCATION: 'location',
  LOCATION_TYPE_KEY: 'locationType',
  LATITUDE_KEY: 'latitude',
  LONGITUDE_KEY: 'longitude',
  LOCATION_NAME_KEY: 'name',
  LOCATION_ADDRESS_KEY: 'address',
  SERVICE_TYPE_VIDEO: 'video',
  SERVICE_TYPE_FILE: 'file',
  FILE_URL_KEY: 'fileUrl',
  FILE_SIZE_KEY: 'fileSize',
  FILE_NAME_KEY: 'fileName',
  SERVICE_TYPE_QR_CODE: 'qrcode',
  QR_CODE_NAME_KEY: 'qrName',
  QR_CODE_DESC_KEY: 'qrDesc',
  QR_CODE_SESSION_TYPE_KEY: 'qrSessionType',
  QR_CODE_PEER_ID_KEY: 'qrPeerId',
  NORMAL_BUSINESS_SERVICE_TYPE: 'business',
  DEFAULT_BUSINESS_SERVICE_TYPE: 'order',

  getCK(): lib.WordArray {
    const k = []

    for (let j = 0; j < 3; j++) {
      for (let i = 1; i < 11; i++) {
        if (i === 10) {
          k.push(0)
        } else {
          k.push(i)
        }
      }
    }

    k.push(1)
    k.push(2)

    return encUtf8.parse(k.join(''))
  },

  getFileExt(filePath: string): string | undefined {
    const extPattern = /\.[a-zA-Z0-9]{1,5}$/

    if (extPattern.test(filePath)) {
      return extPattern.exec(filePath)![0]
    } else {
      return undefined
    }
  },

  getExtendFileFormatUrl(filePath: string): string {
    const ext = this.getFileExt(filePath)?.toLowerCase() ?? ''
    const fileType = FILE_TYPE_BY_EXT.get(ext) ?? this.FILE_TYPE_UNKOWN

    return this.BASE_FILE_TYPE_URL + fileType
  },

  getExtendFileInfo(
    filePath: string,
    fileUrl: string,
    fileSize: number,
    serviceType: string,
  ): string {
    const fileFormatUrl = this.getExtendFileFormatUrl(filePath)

    let filename = '未知文件'

    if (filePath !== '') {
      filename = encBase64.stringify(encUtf8.parse(filePath))
    } else {
      filename = encBase64.stringify(encUtf8.parse(filename))
    }

    let extendString = this.EXTEND_START_FLAG
    extendString += fileFormatUrl + '?'
    extendString += this.SERVICE_TYPE_KEY + '=' + serviceType + '&'
    extendString += this.FILE_URL_KEY + '=' + fileUrl + '&'
    extendString += this.FILE_SIZE_KEY + '=' + fileSize
    extendString += '&' + this.FILE_NAME_KEY + '=' + filename
    extendString += this.EXTEND_END_FLAG

    return extendString
  },

  encodeSessionTextMsg(payload: EncodeTextMsgPayload): string | undefined {
    let extendText: string | undefined = undefined

    switch (payload.dataType) {
      case WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE:
        {
          extendText = payload.data
        }

        break

      case WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE:
        {
          extendText = this.EXTEND_START_FLAG + payload.data + this.EXTEND_END_FLAG
        }

        break

      case WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE:
        {
          const fileInfo = payload.data
          fileInfo.fileThumbnail = this.getExtendFileFormatUrl(fileInfo.fileName ?? '')
          extendText = this.getExtendFileInfo(
            fileInfo.fileName ?? '',
            fileInfo.fileUrl ?? '',
            fileInfo.fileSize,
            this.SERVICE_TYPE_VIDEO,
          )
        }

        break

      case WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE:
        {
          const fileInfo = payload.data
          fileInfo.fileThumbnail = this.getExtendFileFormatUrl(fileInfo.fileName ?? '')
          extendText = this.getExtendFileInfo(
            fileInfo.fileName ?? '',
            fileInfo.fileUrl ?? '',
            fileInfo.fileSize,
            this.SERVICE_TYPE_FILE,
          )
        }

        break

      case WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE:
        {
          const locationInfo = payload.data
          extendText = this.EXTEND_START_FLAG + (locationInfo.mapUrl ?? '') + '?'
          extendText += this.SERVICE_TYPE_KEY + '=' + this.SERVICE_TYPE_LOCATION
          extendText += '&' + this.LOCATION_TYPE_KEY + '=' + locationInfo.locationType
          extendText += '&' + this.LATITUDE_KEY + '=' + locationInfo.latitude
          extendText += '&' + this.LONGITUDE_KEY + '=' + locationInfo.longitude
          extendText +=
            '&' +
            this.LOCATION_NAME_KEY +
            '=' +
            encBase64.stringify(encUtf8.parse(locationInfo.name ?? ''))
          extendText +=
            '&' +
            this.LOCATION_ADDRESS_KEY +
            '=' +
            encBase64.stringify(encUtf8.parse(locationInfo.address ?? ''))
          extendText += this.EXTEND_END_FLAG
        }

        break

      case WL_IDbMsgDataType.WL_DB_MSG_DATA_COMMAND_TYPE:
        {
        }

        break
    }

    if (extendText) {
      const textWordArray = encUtf8.parse(extendText)
      const bufferLen = textWordArray.sigBytes + 4
      let left = 0

      if (bufferLen % 16 > 0) {
        left = 16 - (bufferLen % 16)
      }

      const lenDataBuffer = new ArrayBuffer(4 + left)
      const lenDataView = new DataView(lenDataBuffer)
      lenDataView.setInt32(lenDataBuffer.byteLength - 4, textWordArray.sigBytes)
      const lenDataHexStr = uint8Array2HexStr(new Uint8Array(lenDataBuffer))
      const lenDataWordArray = encHex.parse(lenDataHexStr)

      try {
        const encrypted = AES.encrypt(textWordArray.concat(lenDataWordArray), this.getCK(), {
          mode: modeEcb,
          padding: padZeroPadding,
        })

        return encrypted.toString()
      } catch {}
    }

    return undefined
  },

  decodeSessionTextMsg(data: string): WL_MsgContent | undefined {
    const dbMsgData: ParsedTextMsgData = {
      msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_UNKNOWN_TYPE,
    }

    let extendText = ''

    let decryptedHexText

    try {
      decryptedHexText = AES.decrypt(data, this.getCK(), {
        mode: modeEcb,
        padding: padZeroPadding,
      })
    } catch {
      return undefined
    }

    const textUnit8Data = hexStr2Uint8Array(encHex.stringify(decryptedHexText))

    if (textUnit8Data === undefined || textUnit8Data.length < 4) {
      return undefined
    }

    const textDataLen = new DataView(
      textUnit8Data.buffer,
      textUnit8Data.byteOffset,
      textUnit8Data.byteLength,
    ).getInt32(textUnit8Data.length - 4)

    if (textDataLen < 0 || textDataLen > textUnit8Data.length - 4) {
      return undefined
    }

    extendText = uint8Array2Utf8Str(textUnit8Data.subarray(0, textDataLen))

    if (extendText === '') {
      return undefined
    }

    if (this.EXTEND_MSG_PATTERN.test(extendText)) {
      const result = this.EXTEND_MSG_PATTERN.exec(extendText)
      this.EXTEND_MSG_PATTERN.exec('')

      if (result && result[1]) {
        const content = result[1]
        const paramStart = content.lastIndexOf('?')

        if (paramStart !== -1) {
          const fileUrl = content.slice(0, paramStart)
          const params = new Map<string, string>()

          for (const param of content.slice(paramStart + 1).split('&')) {
            const separator = param.indexOf('=')

            if (separator > 0) {
              params.set(param.slice(0, separator), param.slice(separator + 1))
            }
          }

          const serviceType = params.get(this.SERVICE_TYPE_KEY)

          if (serviceType === this.SERVICE_TYPE_LOCATION) {
            const location: WL_IDbLocationShared = {
              locationType: params.get(this.LOCATION_TYPE_KEY) ?? '',
              latitude: Number.parseFloat(params.get(this.LATITUDE_KEY) ?? '') || 0,
              longitude: Number.parseFloat(params.get(this.LONGITUDE_KEY) ?? '') || 0,
              mapUrl: fileUrl,
            }

            const name = params.get(this.LOCATION_NAME_KEY)
            const address = params.get(this.LOCATION_ADDRESS_KEY)

            if (name !== undefined) location.name = getStringFromBase64(name)

            if (address !== undefined) location.address = getStringFromBase64(address)

            dbMsgData.msgType = WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE
            dbMsgData.location = location
          } else if (
            serviceType === this.SERVICE_TYPE_VIDEO ||
            serviceType === this.SERVICE_TYPE_FILE
          ) {
            const fileInfo = ensureFileInfo(dbMsgData)
            const fileUrlParam = params.get(this.FILE_URL_KEY)
            const fileName = params.get(this.FILE_NAME_KEY)
            const fileSize = Number.parseInt(params.get(this.FILE_SIZE_KEY) ?? '', 10)

            dbMsgData.msgType =
              serviceType === this.SERVICE_TYPE_VIDEO
                ? WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE
                : WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE
            fileInfo.fileUrl = fileUrlParam === undefined ? fileUrl : decodeParam(fileUrlParam)
            fileInfo.fileSize = Number.isFinite(fileSize) ? fileSize : 0

            if (fileName !== undefined) {
              fileInfo.fileName = encBase64.parse(decodeParam(fileName)).toString(encUtf8)
              fileInfo.fileThumbnail = this.getExtendFileFormatUrl(fileInfo.fileName)
            }
          }
        } else {
          dbMsgData.msgType = WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE
          dbMsgData.fileInfo = { fileSize: 0, fileUrl: content, fileName: '' }
        }
      }
    } else if (this.CMD_MSG_PATTERN.test(extendText)) {
      const result = this.CMD_MSG_PATTERN.exec(extendText)
      this.CMD_MSG_PATTERN.exec('')

      if (result && result[1]) {
        dbMsgData.msgType = WL_IDbMsgDataType.WL_DB_MSG_DATA_COMMAND_TYPE
        dbMsgData.command = result[1]
      }
    } else {
      dbMsgData.msgType = WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE
      dbMsgData.textData = extendText
    }

    return toMsgContent(dbMsgData)
  },
}

const FILE_TYPE_BY_EXT = new Map([
  ['.txt', TextMsgDataParser.FILE_TYPE_TXT],
  ['.doc', TextMsgDataParser.FILE_TYPE_DOC],
  ['.docx', TextMsgDataParser.FILE_TYPE_DOC],
  ['.ppt', TextMsgDataParser.FILE_TYPE_PPT],
  ['.pdf', TextMsgDataParser.FILE_TYPE_PDF],
  ['.xls', TextMsgDataParser.FILE_TYPE_XLS],
  ['.mp3', TextMsgDataParser.FILE_TYPE_MP3],
  ['.wav', TextMsgDataParser.FILE_TYPE_WAV],
  ['.html', TextMsgDataParser.FILE_TYPE_HTML],
  ['.rar', TextMsgDataParser.FILE_TYPE_RAR],
  ['.zip', TextMsgDataParser.FILE_TYPE_ZIP],
  ['.raw', TextMsgDataParser.FILE_TYPE_RAW],
])

export { TextMsgDataParser }
