<script lang="ts" setup>
import { useFullscreen } from '@vueuse/core'
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToggleLocales } from '~/composables/useToggleLocales'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { isDev } from '~/shared'
import { useAuthStore } from '~/stores/auth'
import { useSelfInfoStore } from '~/stores/selfInfo'
import { version } from '../../../package.json'
import BindingPhone from '../BindingPhone.vue'
import DeleteAccount from '../DeleteAccount.vue'

const { t } = useI18n()

const { logout } = useAuthStore()
const { isFullscreen, toggle: toggleFullScreen } = useFullscreen()

const { toggle: toggleLocales } = useToggleLocales()

const selfInfoStore = useSelfInfoStore()

const resetPasswordModalVisible = shallowRef(false)
const bindingPhoneModalVisible = shallowRef(false)
const deleteAccountModalVisible = shallowRef(false)

const { data: webGuideUrl } = useWeilaFetch<string>('common/guide', {
  body: () => ({
    type: 'corp-web',
  }),
})

const { data: appGuideUrl } = useWeilaFetch<string>('common/guide', {
  body: () => ({
    type: 'corp-app',
  }),
})

function tryLogout() {
  void logout()
}

const buildTime = new Date(__BUILD_TIME__).toLocaleString()
</script>

<template>
  <div flex="~ justify-between" border-b p4 pr10>
    <UiSpace>
      <img alt="logo" rounded-full size-10 src="/src/assets/logo.png">
      <a-typography-title :style="{ margin: 0, fontSize: '18px' }" :heading="5" max-lg:hidden>
        {{ t('project.name') }}
      </a-typography-title>
      <UiTag color="green" shape="round">
        {{ $t('v-version') }} {{ version }}
      </UiTag>
      <UiTag shape="round" color="gray" space-x-2>
        <i class="i-carbon-code" /> <span>{{ $t('build-time') }} {{ buildTime }}</span>
      </UiTag>
    </UiSpace>
    <UiSpace size="large">
      <li v-if="isDev">
        <a-tooltip :content="t('settings.language')">
          <UiButton class="nav-btn" variant="outline" shape="circle" @click="toggleLocales">
            <template #icon>
              <i class="i-carbon-translate" />
            </template>
          </UiButton>
        </a-tooltip>
      </li>
      <a-trigger trigger="click" position="br" :popup-translate="[0, 8]">
        <UiButton class="nav-btn" variant="outline" shape="circle">
          <template #icon>
            <i class="i-carbon-book" />
          </template>
        </UiButton>
        <template #content>
          <div bg-white border rounded-lg p2 shadow-lg>
            <UiLink
              href="https://docs-weila-work.pages.dev" target="_blank" rel="noopener noreferrer"
              block p2
            >
              {{ t('online-docs') }}
            </UiLink>
            <UiLink :href="webGuideUrl" target="_blank" rel="noopener noreferrer" block p2>
              {{ t('web-guide') }}
            </UiLink>
            <UiLink :href="appGuideUrl" target="_blank" rel="noopener noreferrer" block p2>
              {{ t('app-guide') }}
            </UiLink>
          </div>
        </template>
      </a-trigger>
      <a-tooltip
        :content="isFullscreen
          ? t('settings.navbar.screen.toExit')
          : t('settings.navbar.screen.toFull')
        "
      >
        <UiButton class="nav-btn" variant="outline" shape="circle" @click="toggleFullScreen">
          <template #icon>
            <i v-if="isFullscreen" class="i-carbon-minimize" />
            <i v-else class="i-carbon-maximize" />
          </template>
        </UiButton>
      </a-tooltip>

      <a-dropdown trigger="click" :popup-max-height="false">
        <UiAvatar hover:op75 cursor-pointer :src="selfInfoStore.selfInfo?.avatar">
          <i class="i-carbon-user" />
        </UiAvatar>

        <template #content>
          <div class="p4 flex-col gap-[15px] text-center items-center justify-center">
            <div v-if="selfInfoStore.selfInfo" class="flex flex-col gap-2">
              <div class="text-lg text-primary font-semibold">
                {{ selfInfoStore.selfInfo.name }}
              </div>
              <div class="text-secondary text-sm">
                {{ t('weila-number') }}: {{ selfInfoStore.selfInfo.user_num }}
              </div>
              <div class="flex items-center gap-2">
                <UiTag color="blue" mxa>
                  +{{ selfInfoStore.selfInfo.country_code }} {{ selfInfoStore.selfInfo.bind_phone }}
                </UiTag>
              </div>
            </div>
            <div flex="~ col" mt6 gap2>
              <UiButton @click="bindingPhoneModalVisible = true">
                {{ t('binding-phone') }}
              </UiButton>
              <UiButton @click="resetPasswordModalVisible = true">
                {{ t('button.reset-password') }}
              </UiButton>
              <UiButton @click="tryLogout">
                {{ t('logout') }}
              </UiButton>
              <UiButton intent="danger" @click="deleteAccountModalVisible = true">
                {{ t('button.delete-account') }}
              </UiButton>
            </div>
          </div>
        </template>
      </a-dropdown>
    </UiSpace>
  </div>

  <ResetSelfPasswordModal v-model:open="resetPasswordModalVisible" />
  <BindingPhone v-model:open="bindingPhoneModalVisible" />
  <DeleteAccount v-model:open="deleteAccountModalVisible" />
</template>
