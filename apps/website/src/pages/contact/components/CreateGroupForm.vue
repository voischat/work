<script setup lang="ts">
import type { AvatarUploaderExpose } from '~/types'
import { useQueryClient } from '@tanstack/vue-query'
import * as v from 'valibot'
import { useTemplateRef, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { isRemoteImage } from '~/utils/is'

const props = defineProps<{
  deptId?: number
}>()

const emit = defineEmits<{
  success: []
}>()

const { t } = useI18n()
const qc = useQueryClient()
const avatarUploaderRef = useTemplateRef<AvatarUploaderExpose>('avatarUploaderRef')

const { data: depts } = useWeilaFetch<any[]>('corp/address/get-my-manage-all-dept')

const { form, rules, handleSubmit, reset } = useValibotForm(v.object({
  name: v.pipe(v.string(() => t('form.error.name-nonempty'))),
  dept_id: v.optional(v.number(), () => depts.value?.[0]?.id || 0),
  burst_mode: v.optional(v.number(), 0),
  avatar: v.optional(v.string(), ''),
}))

const { mutate, isPending } = useWeilaMutation('corp/group/create-group', {
  onSuccess() {
    reset()
    toast.success(t('message.success'))
    qc.invalidateQueries({
      queryKey: ['corp/group/get-group-list'],
    })
    qc.invalidateQueries({
      queryKey: ['corp/group/get-my-manage-group-list'],
    })
    emit('success')
  },
})

watchEffect(() => {
  if (props.deptId !== undefined)
    form.value.dept_id = props.deptId
})

const submit = handleSubmit(async (values) => {
  try {
    if (form.value.avatar && !isRemoteImage(form.value.avatar)) {
      if (!(await avatarUploaderRef.value?.upload()))
        return
    }

    mutate(values)
  }
  catch (error) {
    console.error('error', error)
  }
})
</script>

<template>
  <UiForm :rules :model="form" auto-label-width @submit="submit">
    <UiFormItem field="name" :label="t('org-form.name.label')">
      <UiInput v-model="form.name" :maxlength="20" show-word-limit />
    </UiFormItem>
    <UiFormItem field="dept_id" :label="t('member.form.dept.label')">
      <UiSelect
        v-if="props.deptId === undefined"
        allow-search :empty="t('no-data')"
        :model-value="form.dept_id"
        @change="value => form.dept_id = Number(value)"
      >
        <UiOption v-for="{ name, id }, key in depts" :key :value="id" :label="name" />
      </UiSelect>
      <UiInput
        v-else
        :model-value="depts?.find(d => d.id === props.deptId)?.name || ''"
        readonly
      />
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
      <UiButton mla html-type="submit" variant="primary" :loading="isPending">
        {{ t('button.submit') }}
      </UiButton>
    </UiFormItem>
  </UiForm>
</template>
