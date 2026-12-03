import type { DefaultError } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import { useMutation } from '@tanstack/vue-query'
import { toValue } from 'vue'
import { useWeilaApi } from './useWeilaApi'

export function useWeilaMutation<TData = unknown, TVar = any>(
  url: MaybeRefOrGetter<string>,
  options: any = {},
) {
  const weilaApi = useWeilaApi()

  return useMutation<TData, DefaultError, TVar>({
    mutationKey: [
      toValue(url),
    ],
    mutationFn: (body: any) => weilaApi.value.v2.fetch(toValue(url), {
      body,
    }),
    ...options,
  })
}
