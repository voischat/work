<script setup lang="ts">
import * as v from 'valibot'
import { shallowRef, watch } from 'vue'

import { useI18n } from 'vue-i18n'
import { useForm } from 'zod-arco-rules/valibot'
import { toast } from '~/components/ui/toast'
import { useWeilaMutation } from '~/composables/useWeilaMutation'

const emit = defineEmits<{
  success: []
}>()

const { t } = useI18n()

const open = shallowRef(false)

const { form, rules, handleSubmit, reset } = useForm(v.object({
  name: v.pipe(v.string(() => t('form.error.name-nonempty'))),
}))

const { mutate: createApp, isPending } = useWeilaMutation<unknown, { name: string }>('corp/api/manage/create-app', {
  onSuccess() {
    reset()
    toast.success(t('message.success'))
    emit('success')
    open.value = false
  },
})

watch(open, (visible) => {
  if (visible)
    reset()
})

const submit = handleSubmit(() => {
  createApp({ name: form.value.name })
})
</script>

<template>
  <UiButton variant="primary" @click="open = true">
    {{ t('application.create') }}
  </UiButton>
  <a-modal v-model:visible="open" :title="t('application.create')" :footer="false">
    <a-form :rules :model="form" auto-label-width @submit="submit">
      <a-form-item field="name" :label="t('application.name-label')">
        <UiInput v-model="form.name" :maxlength="20" show-word-limit />
      </a-form-item>
      <a-form-item>
        <UiButton mla html-type="submit" variant="primary" :loading="isPending">
          {{ t('button.submit') }}
        </UiButton>
      </a-form-item>
    </a-form>
  </a-modal>
</template>
