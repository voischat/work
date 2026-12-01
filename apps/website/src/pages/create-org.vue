<script setup lang="ts">
import type { AvatarUploaderExpose, Corp } from '~/types'
import { useQueryClient } from '@tanstack/vue-query'
import * as v from 'valibot'
import { useTemplateRef, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { isRemoteImage } from '~/utils/is'

definePage({
  meta: {
    layout: 'plain',
  },
})

const router = useRouter()

const { t } = useI18n()

const { data: corp, isSuccess } = useWeilaFetch<Corp>('corp/org/get-my-org')

watchEffect(() => {
  if (isSuccess.value && corp.value)
    router.push('/home')
})

const avatarUploaderRef = useTemplateRef<AvatarUploaderExpose>('avatarUploaderRef')

const open = defineModel('open', { default: false })

const { rules, form, reset, handleSubmit } = useValibotForm(v.object({
  name: v.pipe(v.string(() => t('form.error.name-nonempty'))),
  avatar: v.optional(v.string(), ''),
}))

const qc = useQueryClient()

const { mutateAsync, isPending } = useWeilaMutation<{
  name: string
  avatar: string
}>('corp/org/create-org', {
  onSuccess() {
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
  if (form.value.avatar && !isRemoteImage(form.value.avatar)) {
    if (!(await upload()))
      return
  }

  await mutateAsync(values)
})
</script>

<template>
  <div pt8>
    <UiForm :rules layout="vertical" mxa w500px border p8 rounded-lg :model="form" @submit="submit">
      <h1 text-2xl text-center leading-loose font-semibold>
        {{ $t('org.create-org') }}
      </h1>
      <UiFormItem field="name" label="企业名">
        <UiInput v-model="form.name" :maxlength="20" show-word-limit />
      </UiFormItem>
      <UiFormItem field="avatar" :label="t('member.form.avatar.label')" :validate-trigger="['change', 'blur']">
        <AvatarUploader ref="avatarUploaderRef" v-model:src="form.avatar" />
      </UiFormItem>
      <UiFormItem class="ui-form-item-actions">
        <UiButton mla variant="primary" :loading="isPending" html-type="submit">
          {{ t('button.submit') }}
        </UiButton>
      </UiFormItem>
    </UiForm>
  </div>
</template>
