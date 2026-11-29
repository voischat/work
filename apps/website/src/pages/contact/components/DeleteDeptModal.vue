<script setup lang="ts">
import type { DeptModel } from '~/api/contact'
import { useQueryClient } from '@tanstack/vue-query'
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useWeilaMutation } from '~/composables/useWeilaMutation'

defineProps<{
  dept?: DeptModel
}>()

const emits = defineEmits(['success'])

const { t } = useI18n()

const open = shallowRef(false)

const qc = useQueryClient()
const { mutate, isPending } = useWeilaMutation('corp/address/delete-dept', {
  onSuccess() {
    open.value = false
    toast.success(t('message.success'))
    qc.invalidateQueries({
      queryKey: ['corp/address/get-my-manage-dept-list'],
    })
    qc.invalidateQueries({
      queryKey: ['corp/address/get-my-manage-all-dept'],
    })
    qc.invalidateQueries({
      queryKey: ['corp/address/get-dept-list'],
    })
    emits('success')
  },
})
</script>

<template>
  <ModalTrigger v-model:open="open" :trigger="{ intent: 'danger' }" :title=" t('delete.modal.title') ">
    <template #content>
      <p>
        {{ t('delete.modal.hint') }} {{ t('delete.modal.content') }}
      </p>
    </template>
    <template #footer>
      <UiButton variant="primary" :loading="isPending" @click="() => mutate({ dept_id: dept?.id })">
        {{ t('button.submit') }}
      </UiButton>
    </template>
  </ModalTrigger>
</template>
