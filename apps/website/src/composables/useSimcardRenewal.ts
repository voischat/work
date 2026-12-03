import type { CreatedRenewOrderDto, NativeOrderDto, RenewOrderDto } from '~/api/simcard'
import type { RenewalEvent, RenewalState, SimCard } from '~/utils/simcard.model'
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import {
  buildCreateRenewOrderBody,
  buildNativeOrderBody,
  readErrorMessage,
  toCreatedRenewOrder,
  toNativeOrder,
  toRenewOrder,
} from '~/utils/simcard'
import { isBusy, isPolling, renew, RENEW_POLL_INTERVAL_MS, SIMCARD_ENDPOINTS } from '~/utils/simcard.model'
import { useWeilaApi } from './useWeilaApi'

export function useSimcardRenewal() {
  const api = useWeilaApi()
  const state = shallowRef<RenewalState>({ kind: 'idle' })
  const polling = computed(() => isPolling(state.value))
  const busy = computed(() => isBusy(state.value))

  let timer: ReturnType<typeof setInterval> | undefined
  let pollInFlight = false

  function dispatch(event: RenewalEvent) {
    state.value = renew(state.value, event)
  }

  function stopTimer() {
    if (timer !== undefined) {
      clearInterval(timer)
      timer = undefined
    }
  }

  async function poll() {
    dispatch({ type: 'TICK' })

    const current = state.value

    if (pollInFlight || (current.kind !== 'awaiting' && current.kind !== 'paid_processing'))
      return

    const orderNo = current.order.orderNo
    pollInFlight = true

    try {
      const dto = await api.value.v2.fetch<RenewOrderDto>(SIMCARD_ENDPOINTS.renewOrder, {
        body: { order_no: orderNo },
      })

      dispatch({
        type: 'ORDER',
        order: toRenewOrder(dto),
      })
    }
    catch {
      dispatch({ type: 'ORDER' })
    }
    finally {
      pollInFlight = false
    }
  }

  async function start(card: SimCard) {
    if (state.value.kind !== 'idle')
      return

    dispatch({ type: 'START', card })

    let order: ReturnType<typeof toCreatedRenewOrder>

    try {
      const dto = await api.value.v2.fetch<CreatedRenewOrderDto>(SIMCARD_ENDPOINTS.createRenewOrder, {
        body: buildCreateRenewOrderBody(card),
      })

      order = toCreatedRenewOrder(dto)
      dispatch({ type: 'CREATE_OK', order })
    }
    catch (error) {
      dispatch({
        type: 'CREATE_ERR',
        message: readErrorMessage(error),
      })
      return
    }

    try {
      const dto = await api.value.v2.fetch<NativeOrderDto>(SIMCARD_ENDPOINTS.createNativeOrder, {
        body: buildNativeOrderBody(order),
      })

      dispatch({
        type: 'PAY_OK',
        native: toNativeOrder(dto),
      })
    }
    catch (error) {
      dispatch({
        type: 'PAY_ERR',
        message: readErrorMessage(error),
      })
    }
  }

  function close() {
    dispatch({ type: 'CLOSE' })
  }

  watch(polling, (active) => {
    if (active) {
      if (timer === undefined)
        timer = setInterval(poll, RENEW_POLL_INTERVAL_MS)
    }
    else {
      stopTimer()
    }
  }, { immediate: true })

  onScopeDispose(stopTimer)

  return {
    state,
    isPolling: polling,
    isBusy: busy,
    start,
    close,
  }
}
