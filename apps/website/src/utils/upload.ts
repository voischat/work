import { useWeilaApi } from '~/composables/useWeilaApi'

export interface UploadOptions {
  fileName?: string
  onProgress?: (percent: number) => void
  timeout?: number
}

export async function uploadFile(file: Blob, options: UploadOptions = {}): Promise<string> {
  const weilaApi = useWeilaApi()
  const formData = new FormData()
  const fileName = options.fileName ?? (file instanceof File
    ? file.name
    : 'file')
  formData.append('file', file, fileName)

  return weilaApi.value.v2.request.post<string>('common/upload-file', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    timeout: options.timeout ?? Math.min(600_000, Math.max(120_000, Math.ceil(file.size / 50_000) * 1000)),
    onUploadProgress: (event: any) => {
      if (event.total)
        options.onProgress?.(Math.round((event.loaded * 100) / event.total))
    },
  })
}
