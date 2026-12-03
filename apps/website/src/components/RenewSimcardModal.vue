<script setup lang="ts">
import type { RenewalState } from '~/utils/simcard.model'
import { useQRCode } from '@vueuse/integrations/useQRCode'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatFen } from '~/utils/simcard'
import { isBusy } from '~/utils/simcard.model'

const props = defineProps<{
  state: RenewalState
}>()

const emit = defineEmits<{
  close: []
}>()

const { t } = useI18n()

const CURRENCY_KEYS: Record<string, string> = {
  CNY: 'simcard.currency.cny',
}

function currencyName(code: string) {
  const key = CURRENCY_KEYS[code]
  return key
    ? t(key)
    : code
}

const open = computed(() => props.state.kind !== 'idle')
const busy = computed(() => isBusy(props.state))
const codeUrl = computed(() => props.state.kind === 'awaiting'
  ? props.state.native.codeUrl
  : '')
const qrcode = useQRCode(codeUrl)

const descriptions = computed(() => {
  const state = props.state

  if (state.kind !== 'awaiting')
    return []

  return [
    {
      label: t('simcard.renew.product'),
      value: state.order.productName,
    },
    {
      label: t('simcard.renew.amount'),
      value: `${formatFen(state.order.amountFen)} ${currencyName(state.order.currency)}`,
    },
    {
      label: t('simcard.renew.order-no'),
      value: state.order.orderNo,
    },
  ]
})

const result = computed(() => {
  const state = props.state

  switch (state.kind) {
    case 'paid_processing':
      return {
        text: t('simcard.renew.paid-processing'),
        icon: 'i-carbon-in-progress',
        tone: 'text-[var(--ui-color-primary)]',
      }
    case 'paid_done':
      return {
        text: t('simcard.renew.paid-done'),
        icon: 'i-carbon-checkmark-filled',
        tone: 'text-[var(--ui-color-success)]',
      }
    case 'closed':
      return {
        text: t('simcard.renew.closed'),
        icon: 'i-carbon-close-filled',
        tone: 'text-[var(--ui-color-text-3)]',
      }
    case 'timed_out':
      return {
        text: t('simcard.renew.timed-out'),
        icon: 'i-carbon-time',
        tone: 'text-[var(--ui-color-warning)]',
      }
    case 'failed':
      return {
        text: state.stage === 'order'
          ? t('simcard.renew.order-inconsistent')
          : state.message || t('simcard.renew.failed'),
        icon: 'i-carbon-warning-alt',
        tone: 'text-[var(--ui-color-danger)]',
      }
    default:
      return { text: '', icon: 'i-carbon-information', tone: '' }
  }
})

function close() {
  if (!busy.value)
    emit('close')
}
</script>

<template>
  <UiModal
    :model-value="open"
    :title="t('simcard.renew.title')"
    :closable="!busy"
    :mask-closable="!busy"
    :esc-to-close="!busy"
    @cancel="close"
  >
    <div v-if="state.kind === 'creating' || state.kind === 'paying'" class="flex items-center gap-3 py-2">
      <UiSpin />
      <div class="min-w-0">
        <div class="text-[var(--ui-color-text-1)]">
          {{ state.kind === 'creating' ? t('simcard.renew.creating') : t('simcard.renew.paying') }}
        </div>
        <div class="break-all text-[var(--ui-color-text-3)]">
          {{ state.card.iccid }}
        </div>
      </div>
    </div>

    <div v-else-if="state.kind === 'awaiting'" class="flex flex-col items-center gap-4">
      <UiDescriptions :data="descriptions" :column="1" bordered class="w-full" />
      <img v-if="qrcode" :src="qrcode" :alt="t('simcard.renew.qr-alt')" class="size-45">
      <div class="text-sm text-[var(--ui-color-text-2)]">
        {{ t('simcard.renew.scan-hint') }}
      </div>
    </div>

    <div v-else-if="state.kind !== 'idle'" class="flex items-start gap-2 py-2">
      <i :class="[result.icon, result.tone]" class="mt-0.5 text-base" />
      <span :class="result.tone" class="text-sm leading-6">{{ result.text }}</span>
    </div>

    <template #footer>
      <UiButton :disabled="busy" @click="close">
        {{ t('simcard.renew.close') }}
      </UiButton>
    </template>
  </UiModal>
</template>
