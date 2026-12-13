<script setup lang="ts">
import { objectEntries } from '@antfu/utils'
import * as v from 'valibot'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { md5 } from '~/utils/md5'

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
  <UiModal v-model="open" :title=" t('button.reset-password')">
    <UiForm id="reset-self-password-form" :model="form" :rules @submit="submit">
      <UiFormItem field="old_password" :label="t('old-password')">
        <UiInputPassword v-model="form.old_password" :maxlength="20" show-word-limit />
      </UiFormItem>
      <UiFormItem field="new_password" :label="t('new-password')">
        <UiInputPassword v-model="form.new_password" :maxlength="20" show-word-limit autocomplete="new-password" />
      </UiFormItem>
    </UiForm>
    <template #footer>
      <div flex justify-end gap-2>
        <UiButton @click="open = false">
          {{ t('button.cancel') }}
        </UiButton>
        <UiButton
          variant="primary" :loading="isPending" html-type="submit"
          form="reset-self-password-form"
        >
          {{ t('button.submit') }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
