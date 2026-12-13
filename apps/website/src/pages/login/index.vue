<script lang="ts" setup>
import type { SendVerifySmsBody } from '~/api/verify-sms'
import type { AuthModel } from '~/stores/auth'
import type { Corp } from '~/types'
import { useToggle } from '@vueuse/core'
import * as v from 'valibot'
import { nextTick, shallowRef, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toast } from '~/components/ui/toast'
import { useLocalCrypto } from '~/composables/useLocalCrypto'
import { useSmsCountdown } from '~/composables/useSmsCountdown'
import { useValibotForm } from '~/composables/useValibotForm'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useWeilaMutation } from '~/composables/useWeilaMutation'
import { autoLogin, tempAccount } from '~/shared/states'
import { useAuthStore } from '~/stores/auth'
import { $inspect } from '~/utils/inspect'
import { md5 } from '~/utils/md5'

definePage({
  meta: {
    layout: 'first',
    requiresAuth: false,
  },
})

const authStore = useAuthStore()
const router = useRouter()
const accountHistoryRecord = useLocalCrypto('account-history-record')

const { t } = useI18n()
const activeTab = shallowRef<'password' | 'sms'>('password')

const { form: loginForm, rules: loginRules, handleSubmit: handleLogin } = useValibotForm(v.object({
  account: v.string(() => t('form.error.account-nonempty')),
  password: v.string(() => t('form.error.password-nonempty')),
}))

const { form: smsLoginForm, rules: smsLoginRules, handleSubmit: handleSmsLogin } = useValibotForm(v.object({
  phone: v.string(() => t('form.error.phone-nonempty')),
  country_code: v.optional(v.string(), '86'),
  verifycode: v.string(() => t('form.error.verify-code-nonempty')),
}))

$inspect(activeTab)

const { data, refetch: refreshImageCode } = useWeilaFetch<{ id: string, image: string }>(
  'common/get-image-verifycode?width=160&height=80',
  {},
  {
    enabled: () => activeTab.value === 'sms',
  },
)

const { mutateAsync: sendSmsVerifyCode, isPending: isSendingMessage } = useWeilaMutation<never, SendVerifySmsBody>('common/send-sms-verifycode')

const imageCodeModalVisible = shallowRef(false)
const imageCode = shallowRef('')
const { countdown, isCounting: isActive, updateSendTime } = useSmsCountdown('sms-login')

watchEffect(() => imageCodeModalVisible.value && refreshImageCode())

const [isRememberPassword, toggleRememberPassword] = useToggle(false)
const privacyAgreed = shallowRef(false)

const { mutateAsync: passwordLogin, isPending: passwordPending } = useWeilaMutation('/corp/auth/login', {
  onSuccess,
  onError: () => {
    autoLogin.value = false
    tempAccount.value.clear()
  },
})

const { mutateAsync: smsLogin, isPending: smsPending } = useWeilaMutation('/corp/auth/login-by-sms', {
  onSuccess,
})

const autoLoginAttempted = shallowRef(false)

if (autoLogin.value && tempAccount.value.size && !autoLoginAttempted.value) {
  autoLoginAttempted.value = true
  passwordLogin({
    account: tempAccount.value.get('account'),
    password: tempAccount.value.get('password'),
  })
}

function onSuccess({ access_token, expires_in, refresh_token, org, account }: AuthModel & {
  org?: Corp
  account: {
    user_number: string
    password: string
    country_code: string
  }
}) {
  authStore.$patch({
    token: access_token,
    expiresIn: expires_in,
    refreshToken: refresh_token,
    loginTime: Date.now(),
  })

  tempAccount.value.set('account', account.user_number)
  tempAccount.value.set('password', account.password)
  tempAccount.value.set('country_code', account.country_code)
  autoLogin.value = true

  if (activeTab.value === 'password' && isRememberPassword.value) {
    accountHistoryRecord.value.set(loginForm.value.account, loginForm.value.password)
  }

  nextTick(() => {
    if (!org)
      router.push('/create-org')
    else
      router.replace('/home')
  })
}

function handleSendSmsCode() {
  if (!data.value?.id) {
    toast.error(t('message.verify-code-error'))
    return
  }

  if (!imageCode.value.trim()) {
    toast.warning(t('binding-phone-form.placeholder.image-verifycode'))
    return
  }

  if (!smsLoginForm.value.phone) {
    toast.error(t('message.get-phone-error'))
    return
  }

  if (!smsLoginForm.value.phone) {
    toast.warning(t('message.please-enter-phone-number'))
    return
  }

  sendSmsVerifyCode({
    phone: smsLoginForm.value.phone,
    countrycode: smsLoginForm.value.country_code || '86',
    verify_id: data.value.id,
    verify_answer: imageCode.value.trim(),
    smstype: 'work-login',
  }, {
    onSuccess: () => {
      toast.success(t('message.success'))
      updateSendTime()
    },
  })
}

const login = handleLogin((values: any) => {
  if (!privacyAgreed.value) {
    toast.error(t('form.error.privacy-agreement-required'))
    return
  }
  passwordLogin({
    ...values,
    password: md5(values.password),
  })
})

const loginBySms = handleSmsLogin((values: any) => {
  if (!privacyAgreed.value) {
    toast.error(t('form.error.privacy-agreement-required'))
    return
  }
  smsLogin(values)
})
</script>

<template>
  <div class="login-form-wrapper">
    <div class="login-brand" text-10 text-center leading-loose my8 font-semibold>
      {{ $t('project-name') }}
    </div>
    <div class="login-form-title" mb-4 color-neutral-500>
      {{ t('login.form.title') }}
    </div>
    <UiTabs v-model:active-key="activeTab">
      <UiTabPane key="password" :title="t('login-by-password')">
        <UiForm :model="loginForm" :rules="loginRules" class="login-form" layout="vertical" @submit="login">
          <UiFormItem field="account" hide-label>
            <UiAutoComplete
              v-model="loginForm.account" :data="Array.from(accountHistoryRecord.keys())"
              :placeholder="t('login.form.userName.placeholder')" clearable relative
              @select="(account: string) => loginForm.password = accountHistoryRecord.get(account) || loginForm.password"
            >
              <template #option="{ data: { label } }">
                <div w-full flex justify-between>
                  <span>
                    {{ label }}
                  </span>
                </div>
              </template>
            </UiAutoComplete>
          </UiFormItem>
          <UiFormItem field="password" hide-label>
            <UiInputPassword
              v-model="loginForm.password"

              :placeholder="t('login.form.password.placeholder')" clearable
            >
              <template #prefix>
                <i class="i-carbon-locked" />
              </template>
            </UiInputPassword>
          </UiFormItem>
          <UiSpace :size="16" direction="vertical">
            <div class="login-form-password-actions">
              <UiCheckbox
                :model-value="isRememberPassword"
                @change="() => toggleRememberPassword()"
              >
                {{ t('login.form.rememberPassword') }}
              </UiCheckbox>
              <RouterLink to="/reset-password">
                <UiLink>{{ t('login.form.forgetPassword') }}</UiLink>
              </RouterLink>
            </div>
            <div flex="~ justify-between">
              <UiCheckbox v-model="privacyAgreed">
                {{ $t('i-have-read-and-agree') }}
              </UiCheckbox>

              <UiLink href="https://www.voiswork.cn/common/corp-web/privacy">
                {{ t('privacy-agreement') }}
              </UiLink>
            </div>
            <UiButton variant="primary" html-type="submit" long :loading="passwordPending" :disabled="!privacyAgreed">
              {{ t('login.form.login') }}
            </UiButton>
          </UiSpace>
        </UiForm>
      </UiTabPane>
      <UiTabPane key="sms" :title="t('login-by-phone')">
        <UiForm :model="smsLoginForm" :rules="smsLoginRules" class="login-form" layout="vertical" @submit="loginBySms">
          <UiFormItem field="phone" hide-label>
            <UiInputGroup flex w-full>
              <UiSelect v-model="smsLoginForm.country_code" w-fit inline>
                <UiOption value="86" label="+86" />
              </UiSelect>
              <UiInput
                v-model="smsLoginForm.phone"
                flex-1
                :placeholder="t('binding-phone-form.placeholder.phone')"
                clearable
              />
            </UiInputGroup>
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
            <UiInput v-model="smsLoginForm.verifycode" clearable style="padding-right: 0">
              <template #suffix>
                <UiButton
                  variant="text"
                  :loading="isSendingMessage"
                  :disabled="!(smsLoginForm.phone && imageCode) || isActive"
                  @click="handleSendSmsCode"
                >
                  {{ isActive ? `${countdown}s` : $t('get-sms-code') }}
                </UiButton>
              </template>
            </UiInput>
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
            <UiButton variant="primary" html-type="submit" long :loading="smsPending" :disabled="!privacyAgreed">
              {{ t('login.form.login') }}
            </UiButton>
          </UiSpace>
        </UiForm>
      </UiTabPane>
    </UiTabs>
    <UiSpace :size="16" w-full direction="vertical" style="margin-top: 16px;">
      <router-link to="/register">
        <UiButton variant="text" long class="login-form-register-btn">
          {{ $t('register.form.title') }}
        </UiButton>
      </router-link>
      <a href="http://static.voischat.cn/common/app-download?type=corp-normal">
        <UiButton variant="text" long class="login-form-register-btn">
          {{ $t('download-android-app') }}
        </UiButton>
      </a>
    </UiSpace>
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

<style scoped>
@media (max-width: 767.98px) {
  .login-form-wrapper {
    width: 100%;
    max-width: 320px;
    margin-inline: auto;
  }

  .login-brand {
    display: none;
  }

  .login-form-title {
    margin-top: 0;
    color: var(--ui-color-text-1);
    font-size: 20px;
  }
}
</style>
