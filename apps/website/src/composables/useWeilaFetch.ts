import type { UseQueryOptions } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryClient } from '~/modules/vue-query'
import { shouldRetryQuery } from '~/utils/queryRetry'
import { pickFromResponse } from '~/utils/response'
import { useWeilaApi } from './useWeilaApi'

type WeilaBody = RequestInit['body'] | Record<string, any>

interface WeilaQueryOptions {
  body?: WeilaBody
  method?: string
  pick?: string[]
  staleTime?: number
}

function weilaQueryKey(url: string, body: unknown, method: string) {
  const [path = '', params = ''] = url.replace(/^\/+/, '').split('?')
  return [path, params, body, method] as const
}

function fetchWeilaVersionQuery<T>(
  version: 'v1' | 'v2',
  url: string,
  options?: WeilaQueryOptions,
): Promise<T> {
  const { body, method = 'POST', pick, staleTime = 0 } = options ?? {}
  const requestUrl = url.replace(/^\/+/, '')
  const weilaApi = useWeilaApi()

  return queryClient.fetchQuery({
    queryKey: weilaQueryKey(requestUrl, body, method),
    queryFn: () => weilaApi.value[version].fetch<T>(requestUrl, {
      body,
      method,
    }),
    staleTime,
  }).then(res => pickFromResponse(res, pick) as T)
}

export function fetchWeilaQuery<T>(
  url: string,
  options?: WeilaQueryOptions,
): Promise<T> {
  return fetchWeilaVersionQuery<T>('v2', url, options)
}

export function fetchWeilaV1Query<T>(
  url: string,
  options?: WeilaQueryOptions,
): Promise<T> {
  return fetchWeilaVersionQuery<T>('v1', url, options)
}

export function useWeilaFetch<T>(
  url: MaybeRefOrGetter<string>,
  options?: {
    body?: MaybeRefOrGetter<RequestInit['body'] | Record<string, any>>
    method?: string
    pick?: string[]
    version?: 'v1' | 'v2'
  },
  tanstackOptions?: Omit<UseQueryOptions<T>, 'queryKey'>,
) {
  const { body, method = 'POST', pick, version = 'v2' } = toValue(options) || {}

  const weilaApi = useWeilaApi()
  const requestUrl = () => toValue(url).replace(/^\/+/, '')
  const requestBody = () => toValue(body)

  const res = useQuery<T>({
    queryKey: computed(() => weilaQueryKey(requestUrl(), requestBody(), method)),
    queryFn: () => weilaApi.value[version].fetch(requestUrl(), {
      body: requestBody(),
      method,
    }),
    retry: (failCount, error) => shouldRetryQuery(failCount, error),
    refetchOnWindowFocus: false,
    ...tanstackOptions,
  })

  return {
    data: computed(() => pickFromResponse(res.data.value, pick)),
    error: res.error,
    isError: res.isError,
    isFetched: res.isFetched,
    isFetching: res.isFetching,
    isLoading: res.isLoading,
    isPending: res.isPending,
    isSuccess: res.isSuccess,
    refetch: res.refetch,
    status: res.status,
  }
}
