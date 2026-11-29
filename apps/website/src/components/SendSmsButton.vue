<script setup lang="ts">
import type { SendVerifySmsBody } from '~/api/verify-sms'
import { useLocalStorage } from '@vueuse/core'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { timestamp } from '~/shared/states'
import { $inspect } from '~/utils/inspect'

const props = defineProps<{
  classes?: string | string[]
  opts: SendVerifySmsBody
}>()

const emits = defineEmits(['success', 'error'])

const { t } = useI18n()

$inspect(() => props.opts)

const lastSendTime = useLocalStorage(`lst-${props.opts.smstype}`, -1)
const countdown = computed(() => 60 - (Math.floor((timestamp.value / 1000) - (lastSendTime.value / 1000))))
const state = computed<'idle' | 'countdown'>(() => countdown.value <= 0
  ? 'idle'
  : 'countdown')

const { mutate: sendSMS, isPending } = useWeilaMutation<SendVerifySmsBody>('common/send-sms-verifycode', {
  onSuccess() {
    toast.success({
      content: t('sendSMS.success.hint'),
    })
    lastSendTime.value = timestamp.value
    emits('success')
  },
  onError() {
    emits('error')
  },

})
</script>

<template>
  <UiButton
    :loading="isPending" :disabled="state === 'countdown'" min-w-30 :class="classes" variant="primary"
    @click="() => sendSMS(opts)"
  >
    {{ state === 'idle' ? t('register.form.getSMS') : countdown }}
  </UiButton>
</template>
