<script setup lang="ts">
import type { Member } from '~/types/api'
import * as v from 'valibot'
import { watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { md5 } from '~/utils/md5'

const props = defineProps<{
  member?: Member
}>()

const { t } = useI18n()

const open = defineModel('open', { default: false })

const { form, handleSubmit, rules, reset } = useValibotForm(v.object({
  password: v.pipe(v.string(() => t('form.error.password-nonempty'))),
  user_id: v.optional(v.number(), () => props.member?.user_id),
}))

watchEffect(() => open.value && reset())

const { mutate, isPending } = useWeilaMutation('corp/address/reset-member-password', {
  onSuccess() {
    toast.success(t('message.success'))
    reset()
    open.value = false
  },
})

const submit = handleSubmit((values: any) => {
  mutate({
    ...values,
    password: md5(values.password),
  })
})
</script>

<template>
  <UiModal v-model="open" :title="t('reset-password.button')">
    <UiDescriptions
      v-if="member"
      :column="2"
      :data="[
        { label: t('name'), value: member.name },
        { label: t('weila-number'), value: member.user_num },
        { label: t('job-number'), value: member.job_num },
        { label: t('phone-number'), value: member.phone },
      ].filter(i => i.value)"
      bordered
      mb4
    />
    <UiForm id="reset-member-password-form" :model="form" :rules layout="vertical" @submit="submit">
      <UiFormItem field="password" :label="t('new-password')">
        <UiInputPassword
          v-model="form.password"
          :placeholder="t('form-placeholder.please-enter-new-password')"
          :maxlength="20" show-word-limit autocomplete="new-password"
        />
      </UiFormItem>
    </UiForm>
    <template #footer>
      <div flex justify-end gap-2>
        <UiButton @click="open = false">
          {{ t('button.cancel') }}
        </UiButton>
        <UiButton
          variant="primary" :loading="isPending" html-type="submit"
          form="reset-member-password-form"
        >
          {{ t('button.submit') }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
