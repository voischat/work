import type { WeilaRes } from '@wl/network'
import { pickWeilaData, v2Query, WeilaErrorCode, weilaLogoutErrorCodes } from '@wl/network'
import { appname, getApiBaseUrl, useWeilaApi } from '~/composables/useWeilaApi'
import { appid, appkey } from '~/shared/const'

export interface UploadOptions {
  fileName?: string
  onProgress?: (percent: number) => void
  timeout?: number
}

interface XhrOutcome {
  status: number
  body: WeilaRes | null
}

function sendUpload(url: string, body: FormData, timeout: number, onProgress?: (percent: number) => void) {
  return new Promise<XhrOutcome>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    xhr.timeout = timeout
    xhr.responseType = 'json'
    xhr.upload.onprogress = (event) => {
      if (event.total)
        onProgress?.(Math.round((event.loaded / event.total) * 100))
    }
    xhr.ontimeout = () => reject(new TypeError(`upload timed out after ${timeout}ms`))
    xhr.onerror = () => reject(new TypeError('network error during upload'))
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.response as WeilaRes | null })
    xhr.send(body)
  })
}

export async function uploadFile(file: Blob, options: UploadOptions = {}): Promise<string> {
  const api = useWeilaApi().value
  const formData = new FormData()
  const fileName = options.fileName ?? (file instanceof File
    ? file.name
    : 'file')
  formData.append('file', file, fileName)

  const query = v2Query(appname, appid.value, appkey.value)
  const url = new URL(`${getApiBaseUrl()}/common/upload-file`)
  for (const [key, value] of Object.entries(query)) {
    if (value)
      url.searchParams.set(key, String(value))
  }

  const timeout = options.timeout ?? Math.min(600_000, Math.max(120_000, Math.ceil(file.size / 50_000) * 1000))

  await api.callHook('request:prepare', { url: 'common/upload-file' })
  const outcome = await sendUpload(url.toString(), formData, timeout, options.onProgress)
  await api.callHook('done')

  if (outcome.status < 200 || outcome.status >= 300) {
    const context = {
      request: url.toString(),
      response: { status: outcome.status },
    }
    await api.callHook('response:error', context)
    throw context
  }

  const res = outcome.body
  if (!res || (res.errcode !== WeilaErrorCode.SUCCESS && res.code !== 200)) {
    if (res && weilaLogoutErrorCodes.includes(res.errcode))
      await api.callHook('auth:error')
    else
      await api.callHook('response:error', { errcode: res?.errcode, errmsg: res?.errmsg })
    throw new Error(JSON.stringify({ errcode: res?.errcode, errmsg: res?.errmsg }))
  }

  const data = pickWeilaData(res) as string
  await api.callHook('success', data)
  return data
}
