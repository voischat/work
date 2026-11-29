<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'
import * as v from 'valibot'
import { watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaMutation } from '~/composables/useWeilaMutation'

const { t } = useI18n()

const open = defineModel('open', { default: false })

const { form, rules, handleSubmit, reset } = useValibotForm(v.object({
  name: v.pipe(v.string(() => t('form.error.name-nonempty'))),
}))

const qc = useQueryClient()

watchEffect(() => open.value && reset())

const { mutate, isPending } = useWeilaMutation('corp/address/create-dept', {
  onSuccess() {
    open.value = false
    toast.success(t('message.success'))
    qc.invalidateQueries({
      queryKey: ['corp/address/get-my-manage-all-dept'],
    })
    qc.invalidateQueries({
      queryKey: ['corp/address/get-my-manage-dept-list'],
    })
    qc.invalidateQueries({
      queryKey: ['corp/address/get-dept-list'],
    })
  },
})

const submit = handleSubmit((values: any) => {
  mutate(values)
})
</script>

<template>
  <ModalTrigger v-model:open="open" :trigger="{ variant: 'primary' }" :title=" t('button.create-dept') ">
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
