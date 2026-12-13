<script setup lang="ts">
import type { SendVerifySmsBody } from '~/api/verify-sms'
import * as v from 'valibot'
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toast } from '~/components/ui/toast'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { md5 } from '~/utils/md5'

definePage({
  meta: {
    layout: 'first',
    requiresAuth: false,
  },
})

const { t } = useI18n()
const router = useRouter()

const { form, rules, handleSubmit } = useValibotForm(v.object({
  phone: v.pipe(
    v.string(() => t('form-error.phone-required')),
    v.minLength(11, () => t('form-error.phone-min-length')),
    v.maxLength(11, () => t('form-error.phone-max-length')),
  ),
  country_code: v.optional(v.string(), '86'),
  verifycode: v.pipe(v.string(() => t('form-error.verifycode-required'))),
  password: v.string(() => t('form-error.password-required')),
}))
const { data, refetch: refreshImageCode } = useWeilaFetch<{ id: string, image: string }>('common/get-image-verifycode?width=160&height=80')

const { mutate: sendSmsVerifyCode, isPending: isSendingMessage } = useWeilaMutation<never, SendVerifySmsBody>('common/send-sms-verifycode')

const imageCodeModalVisible = shallowRef(false)
const imageCode = shallowRef('')

let currentPhoneInfo: {
  phone: string
  countrycode: string
} | null = null

const { mutate: resetPassword, isPending: isSubmiting } = useWeilaMutation('/corp/auth/reset-password', {
  onSuccess() {
    toast.success(t('message.success'))
    router.push('/login')
  },
})

const submit = handleSubmit((values: any) => {
  resetPassword({
    ...values,
    password: md5(values.password),
  })
})

function handleSendSmsCode() {
  if (!form.value.phone) {
    toast.warning(t('message.please-enter-phone-number'))
    return
  }

  currentPhoneInfo = {
    phone: form.value.phone,
    countrycode: form.value.country_code || '86',
  }

  if (data.value) {
    imageCodeModalVisible.value = true
    imageCode.value = ''
    return
  }

  toast.error(t('message.verify-code-error'))
  refreshImageCode()
}

function handleImageCodeConfirm() {
  if (!data.value?.id) {
    toast.error(t('message.verify-code-error'))
    return
  }

  if (!imageCode.value.trim()) {
    toast.warning(t('binding-phone-form.placeholder.image-verifycode'))
    return
  }

  if (!currentPhoneInfo) {
    toast.error(t('message.get-phone-error'))
    return
  }

  sendSmsVerifyCode({
    phone: currentPhoneInfo.phone,
    countrycode: currentPhoneInfo.countrycode,
    verify_id: data.value.id,
    verify_answer: imageCode.value.trim(),
    smstype: 'work-reset-password',
  }, {
    onSuccess: () => {
      imageCodeModalVisible.value = false
      imageCode.value = ''
      toast.success(t('message.success'))
    },
  })
}

function handleImageCodeCancel() {
  imageCodeModalVisible.value = false
  imageCode.value = ''
}
</script>

<template>
  <div class="reset-password-form-wrapper">
    <div class="reset-password-form-title" mb-4>
      {{ t('reset-password-form.title') }}
    </div>

    <UiForm :model="form" :rules layout="vertical" @submit="submit">
      <UiFormItem field="phone" hide-label>
        <UiInputGroup>
          <UiSelect v-model="form.country_code" style="width: 90px" :placeholder="t('binding-phone-form.placeholder.country-code')">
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

      <UiFormItem field="verifycode" hide-label>
        <UiInput
          v-model="form.verifycode"
          :placeholder="$t('verify-code')"
          clearable
        >
          <template #suffix>
            <UiButton
              variant="text"
              :loading="isSendingMessage"
              :disabled="!form.phone"
              @click="handleSendSmsCode"
            >
              {{ $t('get-sms-code') }}
            </UiButton>
          </template>
        </UiInput>
      </UiFormItem>

      <UiFormItem field="password" hide-label>
        <UiInputPassword
          v-model="form.password"
          :placeholder="t('form-placeholder.please-enter-new-password')"
          clearable
        />
      </UiFormItem>

      <UiButton variant="primary" html-type="submit" :loading="isSubmiting" long>
        {{ t('button.submit') }}
      </UiButton>
      <UiButton variant="text" long mt-4 @click="() => router.go(-1)">
        {{ t('button.login') }}
      </UiButton>
    </UiForm>

    <UiModal
      v-model="imageCodeModalVisible"
      :title="t('img-verify-code')"
      :footer="false"
      @cancel="handleImageCodeCancel"
    >
      <div space-y-8>
        <div flex gap2>
          <UiInput
            v-model="imageCode"
            :placeholder="t('binding-phone-form.placeholder.image-verifycode')"
            clearable
            :maxlength="6"
          />
          <img v-if="data?.image" :src="data.image" @click="() => refreshImageCode()">
        </div>
        <div flex gap4>
          <div flex-1 />
          <UiButton @click="handleImageCodeCancel">
            {{ $t('button.cancel') }}
          </UiButton>
          <UiButton variant="primary" @click="handleImageCodeConfirm">
            {{ $t('button.ok') }}
          </UiButton>
        </div>
      </div>
    </UiModal>
  </div>
</template>

<style lang="less" scoped>
.reset-password-form {
  &-wrapper {
    width: 320px;
  }

  &-title {
    color: var(--ui-color-text-1);
    font-weight: 500;
    font-size: 24px;
    line-height: 32px;
  }
}
</style>
