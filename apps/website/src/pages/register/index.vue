<script lang="ts" setup>
import type { SendVerifySmsBody } from '~/api/verify-sms'
import * as v from 'valibot'
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toast } from '~/components/ui/toast'
import { useSmsCountdown } from '~/composables/useSmsCountdown'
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

const { form, rules, handleSubmit } = useValibotForm(v.object({
  phone: v.pipe(
    v.string(() => t('form.error.phone-nonempty')),
    v.minLength(11, () => t('form.error.phone-minLength')),
    v.maxLength(11, () => t('form.error.phone-maxLength')),
  ),
  country_code: v.optional(v.string(), '86'),
  verifycode:
    v.string(() => t('form.error.verify-code-nonempty')),
  password:
    v.string(() => t('form.error.password-nonempty')),
}))
const { data, refetch: refreshImageCode } = useWeilaFetch<{ id: string, image: string }>('common/get-image-verifycode?width=160&height=80')

const { mutateAsync: sendSmsVerifyCode, isPending: isSendingMessage } = useWeilaMutation<never, SendVerifySmsBody>('common/send-sms-verifycode')

const router = useRouter()
const privacyAgreed = shallowRef(false)

const { mutate: regist } = useWeilaMutation<{
  phone: string
  country_code: string
  password: string
}>('/corp/auth/regist', {
  onSuccess() {
    router.push('/login')
    toast.success(t('message.success'))
  },
})

const imageCode = shallowRef('')
const { countdown, isCounting: isActive, updateSendTime } = useSmsCountdown('sms-register')

function handleSendSmsCode() {
  if (!data.value?.id) {
    toast.error(t('message.verify-code-error'))
    return
  }

  if (!imageCode.value.trim()) {
    toast.warning(t('binding-phone-form.placeholder.image-verifycode'))
    return
  }

  if (!form.value.phone) {
    toast.error(t('message.get-phone-error'))
    return
  }

  sendSmsVerifyCode({
    phone: form.value.phone,
    countrycode: '86',
    verify_id: data.value.id,
    verify_answer: imageCode.value.trim(),
    smstype: 'work-regist',
  }, {
    onSuccess: () => {
      toast.success(t('message.success'))
      updateSendTime()
    },
  })
}

const submit = handleSubmit((values: any) => {
  if (!privacyAgreed.value) {
    toast.error(t('form.error.privacy-agreement-required'))
    return
  }
  regist({
    phone: values.phone,
    country_code: values.country_code || '86',
    verifycode: values.verifycode,
    password: md5(values.password),
  })
})
</script>

<template>
  <div class="login-form-wrapper">
    <div text-10 text-center leading-loose my8 font-semibold>
      {{ $t('project-name') }}
    </div>
    <div class="login-form-title" mb4 color-neutral-500>
      {{ t('register.form.title') }}
    </div>
    <UiForm :model="form" :rules class="login-form" layout="vertical" @submit="submit">
      <UiFormItem field="phone" hide-label>
        <UiInput
          v-model="form.phone" :maxlength="20" :placeholder="t('register.form.phone.placeholder')" clearable
          show-word-limit
        >
          <template #prepend>
            <UiTag>
              +86
            </UiTag>
          </template>
        </UiInput>
      </UiFormItem>

      <UiFormItem>
        <UiSpace>
          <UiInput
            v-model="imageCode"
            clearable
            :maxlength="6"
            :placeholder="t('binding-phone-form.placeholder.image-verifycode')"
          />
          <img v-if="data?.image" :src="data.image" min-w-30 @click="() => refreshImageCode()">
        </UiSpace>
      </UiFormItem>

      <UiFormItem field="verifycode" hide-label>
        <UiInput v-model="form.verifycode" :placeholder="t('register.form.verifyCode.placeholder')" clearable style="padding-right: 0">
          <template #suffix>
            <UiButton
              variant="text"
              :loading="isSendingMessage"
              :disabled="!(form.phone && imageCode) || isActive"
              @click="handleSendSmsCode"
            >
              {{ isActive ? `${countdown}s` : $t('get-sms-code') }}
            </UiButton>
          </template>
        </UiInput>
      </UiFormItem>

      <UiFormItem field="password" hide-label>
        <UiInputPassword v-model="form.password" :placeholder="t('login.form.password.placeholder')" clearable>
          <template #prefix>
            <i class="i-carbon-locked" />
          </template>
        </UiInputPassword>
      </UiFormItem>

      <UiSpace :size="16" direction="vertical">
        <div flex="~ justify-between">
          <UiCheckbox v-model="privacyAgreed">
            {{ $t('i-have-read-and-agree') }}
          </UiCheckbox>

          <UiLink href="https://www.voiswork.cn/common/corp-web/privacy">
            {{ t('privacy-agreement') }}
          </UiLink>
        </div>
        <UiButton variant="primary" long html-type="submit" :disabled="!privacyAgreed">
          {{ t('register.form.submit') }}
        </UiButton>

        <router-link to="/login">
          <UiButton variant="text" long class="login-form-register-btn">
            {{ t('register.form.login') }}
          </UiButton>
        </router-link>
      </UiSpace>
    </UiForm>
  </div>
</template>

<style lang="less" scoped>
.login-form {
  &-wrapper {
    width: 320px;
  }

  &-title {
    font-weight: 500;
    font-size: 24px;
    line-height: 32px;
  }

  &-sub-title {
    color: var(--ui-color-text-3);
    font-size: 16px;
    line-height: 24px;
  }

  &-error-msg {
    height: 32px;
    color: var(--ui-color-danger);
    line-height: 32px;
  }

  &-password-actions {
    display: flex;
    justify-content: space-between;
  }

  &-register-btn {
    color: var(--ui-color-text-3) !important;
  }
}
</style>
