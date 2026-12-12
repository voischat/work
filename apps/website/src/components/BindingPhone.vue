<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'
import * as v from 'valibot'
import { shallowRef, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'

const { t } = useI18n()

const open = defineModel('open', { default: false })

const { form, rules, handleSubmit, reset } = useValibotForm(v.object({
  phone: v.pipe(v.string(() => t('binding-phone-form.err-msg.phone-required'))),
  country_code: v.optional(v.string(), '86'),
  verifycode: v.pipe(
    v.string(() => t('binding-phone-form.err-msg.verifycode-required')),
    v.minLength(4, () => t('binding-phone-form.err-msg.verifycode-min')),
    v.maxLength(6, () => t('binding-phone-form.err-msg.verifycode-max')),
  ),
}))

watchEffect(() => open.value && reset())

const qc = useQueryClient()

const { mutate, isPending } = useWeilaMutation('corp/user/bind-phone', {
  onSuccess() {
    open.value = false
    toast.success(t('message.success'))
    reset()
    qc.invalidateQueries({
      queryKey: ['corp/user/get-selfinfo'],
    })
  },
})

const submit = handleSubmit((values: any) => {
  mutate(values)
})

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
      <div>{{ t('binding-phone-form.title') }}</div>
    </template>

    <p mx4 mb8 class="text-[var(--ui-color-text-2)]">
      {{ $t('binding-phone-hint') }}
    </p>

    <UiForm style="margin: 0 auto; width: fit-content;" :model="form" :rules layout="vertical" @submit="submit">
      <UiFormItem field="phone" hide-label>
        <UiInputGroup>
          <UiSelect v-model="form.country_code" style="width: 100px" :placeholder="t('binding-phone-form.placeholder.country-code')">
            <UiOption value="86" label="+86" />
            <UiOption value="852" label="+852" />
            <UiOption value="853" label="+853" />
            <UiOption value="886" label="+886" />
          </UiSelect>
          <UiInput
            v-model="form.phone"
            :placeholder="t('binding-phone-form.placeholder.phone')"
            clearable
          />
        </UiInputGroup>
      </UiFormItem>

      <UiFormItem field="country_code">
        <div flex gap2>
          <UiInput
            v-model="verifyImageAnswer"
            :placeholder="t('binding-phone-form.placeholder.image-verifycode')"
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
            :placeholder="t('binding-phone-form.placeholder.sms-verifycode')"
            clearable
          />
          <SendSmsButton
            :opts="{
              phone: form.phone,
              countrycode: form.country_code || '86',
              verify_id: verifyImageData?.id || '',
              verify_answer: verifyImageAnswer,
              smstype: 'work-bind-phone',
            }"
          />
        </div>
      </UiFormItem>

      <UiFormItem class="ui-form-item-actions">
        <UiButton mla variant="primary" html-type="submit" :loading="isPending">
          {{ t('button.submit') }}
        </UiButton>
      </UiFormItem>
    </UiForm>
  </UiModal>
</template>
