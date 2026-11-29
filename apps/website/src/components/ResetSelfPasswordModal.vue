<script setup lang="ts">
import { objectEntries } from '@antfu/utils'
import md5 from 'md5'
import * as v from 'valibot'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaMutation } from '~/composables/useWeilaMutation'

const { t } = useI18n()

const open = defineModel('open', { default: false })

const { form, handleSubmit, rules, reset } = useValibotForm(v.object({
  old_password: v.pipe(v.string(() => t('form.error.old-password-nonempty'))),
  new_password: v.pipe(v.string(() => t('form.error.new-password-nonempty'))),
}))

const { mutate, isPending } = useWeilaMutation('corp/user/change-password', {
  onSuccess() {
    toast.success(t('message.success'))
    reset()
    open.value = false
  },
})

const submit = handleSubmit((values) => {
  mutate(Object.fromEntries(objectEntries(values).map(([key, value]) => [
    key,
    md5(value),
  ])))
})
</script>

<template>
  <UiModal v-model="open" :title=" t('button.reset-password')" :footer="false">
    <UiForm :model="form" :rules @submit="submit">
      <UiFormItem field="old_password" :label="t('old-password')">
        <UiInput v-model="form.old_password" :maxlength="20" show-word-limit type="password" />
      </UiFormItem>
      <UiFormItem field="new_password" :label="t('new-password')">
        <UiInput v-model="form.new_password" :maxlength="20" show-word-limit type="password" />
      </UiFormItem>
      <UiFormItem>
        <UiButton mla variant="primary" :loading="isPending" html-type="submit">
          {{ t('button.submit') }}
        </UiButton>
      </UiFormItem>
    </UiForm>
  </UiModal>
</template>
