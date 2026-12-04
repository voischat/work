<script setup lang="ts">
import type { AvatarUploaderExpose } from '~/types'
import { useQueryClient } from '@tanstack/vue-query'
import * as v from 'valibot'
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { useWeilaStore } from '~/stores/weila'
import { invalidateOrgData } from '~/utils/invalidateOrgData'
import { isRemoteImage } from '~/utils/is'

const props = defineProps<{
  group?: any
}>()
const emits = defineEmits(['success'])

const { t } = useI18n()
const weilaStore = useWeilaStore()
const qc = useQueryClient()

const open = defineModel<boolean>('open', { default: false })

const avatarUploaderRef = useTemplateRef<AvatarUploaderExpose>('avatarUploaderRef')

const { form, rules, handleSubmit, reset } = useValibotForm(v.object({
  name: v.optional(v.string(), () => props.group?.name),
  burst_mode: v.optional(v.number(), () => props.group?.burst_mode),
  group_id: v.optional(v.number(), () => props.group?.id),
  avatar: v.optional(v.string(), () => props.group?.avatar),
}), {
  watch: [
    () => props.group,
  ],
})

const { mutateAsync: change, isPending } = useWeilaMutation('corp/group/change-group', {
  onSuccess: () => {
    open.value = false
    toast.success(t('message.success'))
    invalidateOrgData(qc)
    emits('success')
    reset()
    weilaStore.core?.weila_refreshSessionList()
  },
})

const submit = handleSubmit(async (values) => {
  const upload = avatarUploaderRef.value?.upload
  if (!upload)
    return
  if (form.value.avatar !== props.group?.avatar && !isRemoteImage(form.value.avatar || '')) {
    if (!(await upload()))
      return
  }

  change(values)
})
</script>

<template>
  <div v-if="$slots.default" inline-block @click="open = true">
    <slot />
  </div>
  <UiModal v-model="open" :title=" t('button.edit-group') " :footer="false">
    <UiForm :rules :model="form" auto-label-width @submit="submit">
      <UiFormItem field="name" :label="t('org-form.name.label')">
        <UiInput v-model="form.name" :maxlength="20" show-word-limit />
      </UiFormItem>
      <UiFormItem field="avatar" :label="t('avatar')">
        <AvatarUploader ref="avatarUploaderRef" v-model:src="form.avatar" />
      </UiFormItem>
      <UiFormItem field="burst_mode" :label="t('burst-mode')">
        <UiRadioGroup v-model="form.burst_mode" direction="vertical">
          <UiRadio :value="0">
            {{ t('burst-mode-0') }}
          </UiRadio>
          <UiRadio :value="1">
            {{ t('burst-mode-1') }}
          </UiRadio>
        </UiRadioGroup>
      </UiFormItem>
      <UiFormItem class="ui-form-item-actions">
        <UiButton mla variant="primary" :loading="isPending" html-type="submit">
          {{ t('button.submit') }}
        </UiButton>
      </UiFormItem>
    </UiForm>
  </UiModal>
</template>
