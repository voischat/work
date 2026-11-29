<script setup lang="ts">
import type { DeptModel } from '~/api/contact'
import { useQueryClient } from '@tanstack/vue-query'
import * as v from 'valibot'
import { watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaMutation } from '~/composables/useWeilaMutation'

const props = defineProps<{
  dept?: DeptModel
}>()

const emits = defineEmits(['success'])

const { t } = useI18n()

const open = defineModel('open', { default: false })

const { form, rules, handleSubmit, reset } = useValibotForm(v.object({
  dept_id: v.optional(v.number(), () => props.dept?.id),
  name: v.optional(v.string(), () => props.dept?.name),
}))

watchEffect(() => open.value && reset())

const qc = useQueryClient()

const { mutateAsync, isPending } = useWeilaMutation('corp/address/change-dept', {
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

watch(open, (val) => {
  if (val)
    form.value.name = props.dept?.name || ''
})

const submit = handleSubmit((values: any) => {
  mutateAsync({
    ...values,
    dept_id: props.dept!.id,
  })
})
</script>

<template>
  <ModalTrigger v-model:open="open" :title=" t('edit')">
    <template #content>
      <UiForm :rules :model="form" @submit="submit">
        <UiFormItem field="name" :label="t('org-form.name.label')">
          <UiInput v-model="form.name" :maxlength="20" show-word-limit />
        </UiFormItem>

        <UiButton variant="primary" mla w-fit :loading="isPending" html-type="submit">
          {{ t('button.submit') }}
        </UiButton>
      </UiForm>
    </template>
  </ModalTrigger>
</template>
