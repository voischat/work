<script setup lang="ts">
import type { Member } from '~/types/api'
import md5 from 'md5'
import * as v from 'valibot'
import { watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaMutation } from '~/composables/useWeilaMutation'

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
  <UiModal v-model="open" :title="t('reset-password.button')" :footer="false">
    <UiDescriptions
      v-if="member"
      :column="1"
      :data="[
        { label: t('name'), value: member.name },
        { label: t('weila-number'), value: member.user_num },
        { label: t('job-number'), value: member.job_num },
        { label: t('phone-number'), value: member.phone },
      ].filter(i => i.value)"
      bordered
      mb4
    />
    <UiForm :model="form" :rules layout="vertical" @submit="submit">
      <UiFormItem field="password">
        <UiInput v-model="form.password" :placeholder="t('password')" :maxlength="20" show-word-limit type="password" />
      </UiFormItem>
      <UiFormItem>
        <UiButton mla variant="primary" :loading="isPending" html-type="submit">
          {{ t('button.submit') }}
        </UiButton>
      </UiFormItem>
    </UiForm>
  </UiModal>
</template>
