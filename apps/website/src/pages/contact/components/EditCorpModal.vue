<script setup lang="ts">
import type { AvatarUploaderExpose, Corp } from '~/types'
import { useQueryClient } from '@tanstack/vue-query'
import * as v from 'valibot'
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { isRemoteImage } from '~/utils/is'

const { t } = useI18n()

const open = defineModel('open', { default: false })

const { data: corp } = useWeilaFetch<Corp>('corp/org/get-my-org', {}, {
  enabled: computed(() => open.value),
})

const avatarUploaderRef = useTemplateRef<AvatarUploaderExpose>('avatarUploaderRef')

const { rules, form, reset, handleSubmit } = useValibotForm(v.object({
  name: v.optional(v.string(), () => corp.value?.name),
  avatar: v.optional(v.string(), () => corp.value?.avatar),
}), {
  watch: [corp],
})

const formRef = useTemplateRef('formRef')

const qc = useQueryClient()

const { mutateAsync: change, isPending } = useWeilaMutation('corp/org/change-org', {
  onSuccess: () => {
    reset()
    open.value = false
    toast.success(t('message.success'))
    qc.invalidateQueries({
      queryKey: ['corp/org/get-my-org'],
    })
  },
})

const submit = handleSubmit(async (values: any) => {
  const upload = avatarUploaderRef.value?.upload
  if (!upload)
    return
  if (form.value.avatar !== corp.value?.avatar && !isRemoteImage(form.value.avatar || '')) {
    if (!(await upload()))
      return
  }

  await change(values)
})
</script>

<template>
  <ModalTrigger v-model:open="open" :title=" t('edit') ">
    <template #content>
      <UiForm ref="formRef" :rules :model="form" @submit="submit">
        <UiFormItem field="name" :label="t('org-form.name.label')">
          <UiInput v-model="form.name" :maxlength="20" show-word-limit />
        </UiFormItem>
        <UiFormItem field="avatar" :label="t('member.form.avatar.label')" :validate-trigger="['change', 'blur']">
          <AvatarUploader ref="avatarUploaderRef" v-model:src="form.avatar" />
        </UiFormItem>
      </UiForm>
    </template>
    <template #footer>
      <UiButton variant="primary" :loading="isPending" @click="(e) => formRef?.handleSubmit(e)">
        {{ t('button.submit') }}
      </UiButton>
    </template>
  </ModalTrigger>
</template>
