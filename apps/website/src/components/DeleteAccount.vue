<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'
import * as v from 'valibot'
import { shallowRef, useTemplateRef, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { useAuthStore } from '~/stores/auth'

const { t } = useI18n()

const open = defineModel('open', { default: false })

const formRef = useTemplateRef('formRef')

const { form, rules, handleSubmit, reset } = useValibotForm(v.object({
  phone: v.pipe(v.string(() => t('form.error.phone-nonempty'))),
  country_code: v.optional(v.string(), '86'),
  verifycode: v.string(() => t('form.error.verify-code-nonempty')),
}))

watchEffect(() => open.value && reset())

const qc = useQueryClient()

const authStore = useAuthStore()

const { mutate, isPending } = useWeilaMutation('corp/user/unregist', {
  async onSuccess() {
    open.value = false
    toast.success(t('message.success'))
    reset()
    qc.invalidateQueries({
      queryKey: ['corp/user/get-selfinfo'],
    })

    await authStore.logout()
  },
})

const submit = handleSubmit((values: any) => {
  mutate(values)
})

const confirmSubmit = () => formRef.value?.handleSubmit(new Event('submit'))

const verifyImageAnswer = shallowRef('')
const { data: verifyImageData, refetch: refreshImageCode } = useWeilaFetch<{ id: string, image: string }>(
  'common/get-image-verifycode?width=160&height=80',
  {},
  {
    enabled: open,
  },
)
</script>

<template>
  <UiModal v-model="open" :footer="false">
    <template #title>
      <div>{{ t('delete-account-form.title') }}</div>
    </template>

    <UiForm ref="formRef" style="margin: 0 auto; width: fit-content;" :model="form" :rules layout="vertical" @submit="submit">
      <UiFormItem field="phone" hide-label>
        <UiInputGroup>
          <UiSelect v-model="form.country_code" style="width: 100px">
            <UiOption value="86" label="+86" />
            <UiOption value="852" label="+852" />
            <UiOption value="853" label="+853" />
            <UiOption value="886" label="+886" />
          </UiSelect>
          <UiInput
            v-model="form.phone"
            :placeholder="t('phone')"
            clearable
          />
        </UiInputGroup>
      </UiFormItem>

      <UiFormItem field="country_code">
        <div flex gap2>
          <UiInput
            v-model="verifyImageAnswer"
            :placeholder="t('img-verify-code')"
            clearable
            :maxlength="6"
          />
          <img v-if="verifyImageData?.image" :src="verifyImageData.image" w-30 @click="() => refreshImageCode()">
        </div>
      </UiFormItem>

      <UiFormItem field="verifycode">
        <div flex gap2>
          <UiInput
            v-model="form.verifycode"
            :placeholder="t('sms-verify-code')"
            clearable
          />
          <SendSmsButton
            :opts="{
              phone: form.phone,
              countrycode: form.country_code || '86',
              verify_id: verifyImageData?.id || '',
              verify_answer: verifyImageAnswer,
              smstype: 'work-unregist',
            }"
          />
        </div>
      </UiFormItem>

      <UiFormItem>
        <UiPopconfirm
          :content="t('delete-account-form.confirm-content')"
          type="warning"
          @ok="confirmSubmit"
        >
          <UiButton mla variant="primary" :loading="isPending">
            {{ t('button.submit') }}
          </UiButton>
        </UiPopconfirm>
      </UiFormItem>
    </UiForm>
  </UiModal>
</template>
