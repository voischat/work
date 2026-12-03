import { isWeilaRes } from '@wl/network'
import { toastError } from './errorToast'

export function requestErrorMessage(error: any): string {
  if (isWeilaRes(error))
    return `${error.errcode}${error.errmsg}`

  if (error?.error)
    return String(error.error)

  if (typeof error?.response?.status === 'number') {
    const statusText = error.response.statusText
      ? `: ${error.response.statusText}`
      : ''
    return `${error.response.status}${statusText}`
  }

  if (error?.name === 'TimeoutError' || error?.name === 'AbortError')
    return '请求超时'

  return '网络请求失败'
}

export function reportRequestError(error: any): void {
  console.error('error', error)
  toastError(requestErrorMessage(error))
}
