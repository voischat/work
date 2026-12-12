<script lang="ts" setup>
import { useFullscreen } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToggleLocales } from '~/composables/useToggleLocales'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useTheme } from '~/modules/theme'
import { isDev } from '~/shared'
import { useAuthStore } from '~/stores/auth'
import { useSelfInfoStore } from '~/stores/selfInfo'
import { version } from '../../../package.json'

withDefaults(defineProps<{
  showMenu?: boolean
}>(), {
  showMenu: false,
})
const emit = defineEmits<{
  toggleMenu: []
}>()
const LazyResetPasswordModal = defineAsyncComponent(() => import('../ResetSelfPasswordModal.vue'))
const LazyBindingPhone = defineAsyncComponent(() => import('../BindingPhone.vue'))
const LazyDeleteAccount = defineAsyncComponent(() => import('../DeleteAccount.vue'))

const { t } = useI18n()

const profileOpen = shallowRef(false)

const { logout } = useAuthStore()
const { isFullscreen, toggle: toggleFullScreen } = useFullscreen()

const { toggle: toggleLocales } = useToggleLocales()

const { resolved, toggle: toggleTheme } = useTheme()
const themeLabel = computed(() => resolved.value === 'dark'
  ? t('settings.navbar.theme.toLight')
  : t('settings.navbar.theme.toDark'))

const selfInfoStore = useSelfInfoStore()
const { selfInfo } = storeToRefs(selfInfoStore)

const resetPasswordModalVisible = shallowRef(false)
const bindingPhoneModalVisible = shallowRef(false)
const deleteAccountModalVisible = shallowRef(false)
const guideOpen = shallowRef(false)

const { data: webGuideUrl } = useWeilaFetch<string>('common/guide', {
  body: () => ({
    type: 'corp-web',
  }),
}, {
  enabled: computed(() => guideOpen.value),
})

const { data: appGuideUrl } = useWeilaFetch<string>('common/guide', {
  body: () => ({
    type: 'corp-app',
  }),
}, {
  enabled: computed(() => guideOpen.value),
})

function tryLogout() {
  void logout()
}

const buildTime = new Date(__BUILD_TIME__).toLocaleString()
</script>

<template>
  <div class="navbar" flex="~ justify-between items-center" border-b>
    <UiSpace>
      <div v-if="showMenu" class="navbar-menu">
        <UiButton variant="text" shape="circle" @click="emit('toggleMenu')">
          <template #icon>
            <i class="i-carbon-menu" />
          </template>
        </UiButton>
      </div>
      <img alt="logo" rounded-full size-10 max-md:size-8 src="/src/assets/logo.png">
      <h1 :style="{ margin: 0, fontSize: '18px' }" max-lg:hidden>
        {{ t('project.name') }}
      </h1>
      <div class="navbar-meta">
        <UiTag color="green" shape="round">
          {{ $t('v-version') }} {{ version }}
        </UiTag>
        <UiTag shape="round" color="gray" space-x-2>
          <i class="i-carbon-code" /> <span>{{ $t('build-time') }} {{ buildTime }}</span>
        </UiTag>
      </div>
    </UiSpace>
    <UiSpace size="large">
      <div class="navbar-desktop">
        <li v-if="isDev">
          <UiTooltip :content="t('settings.language')">
            <template #trigger="{ props: triggerProps }">
              <UiButton v-bind="triggerProps" class="nav-btn" variant="outline" shape="circle" @click="toggleLocales">
                <template #icon>
                  <i class="i-carbon-translate" />
                </template>
              </UiButton>
            </template>
          </UiTooltip>
        </li>
        <UiPopover v-model:open="guideOpen" side="bottom" align="end" :side-offset="8">
          <template #trigger="{ props: triggerProps }">
            <UiButton v-bind="triggerProps" class="nav-btn" variant="outline" shape="circle">
              <template #icon>
                <i class="i-carbon-book" />
              </template>
            </UiButton>
          </template>
          <div border rounded-lg p2 shadow-lg class="bg-[var(--ui-color-bg-1)]">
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
        </UiPopover>
        <UiTooltip
          :content="isFullscreen
            ? t('settings.navbar.screen.toExit')
            : t('settings.navbar.screen.toFull')
          "
        >
          <template #trigger="{ props: triggerProps }">
            <UiButton v-bind="triggerProps" class="nav-btn" variant="outline" shape="circle" @click="toggleFullScreen">
              <template #icon>
                <i v-if="isFullscreen" class="i-carbon-minimize" />
                <i v-else class="i-carbon-maximize" />
              </template>
            </UiButton>
          </template>
        </UiTooltip>
      </div>

      <UiTooltip :content="themeLabel">
        <template #trigger="{ props: triggerProps }">
          <UiButton v-bind="triggerProps" class="nav-btn" variant="outline" shape="circle" :aria-label="themeLabel" @click="toggleTheme">
            <template #icon>
              <i v-if="resolved === 'dark'" class="i-carbon-sun" />
              <i v-else class="i-carbon-moon" />
            </template>
          </UiButton>
        </template>
      </UiTooltip>

      <UiPopover v-model:open="profileOpen" side="bottom" align="start" :side-offset="8">
        <template #trigger="{ props: triggerProps }">
          <button
            v-bind="triggerProps"
            type="button"
            class="flex items-center border-0 bg-transparent p-0 cursor-pointer"
            :aria-label="selfInfo?.name ?? 'Account'"
          >
            <UiAvatar hover:op75 :src="selfInfo?.avatar">
              <i class="i-carbon-user" />
            </UiAvatar>
          </button>
        </template>

        <div class="p4 flex-col gap-[15px] text-center items-center justify-center bg-[var(--ui-color-bg-1)] border rounded-lg shadow-lg min-w-[220px]">
          <div v-if="selfInfo" class="flex flex-col gap-2">
            <div class="text-lg text-primary font-semibold">
              {{ selfInfo.name }}
            </div>
            <div class="text-secondary text-sm">
              {{ t('weila-number') }}: {{ selfInfo.user_num }}
            </div>
            <div class="flex items-center gap-2">
              <UiTag color="blue" mxa>
                +{{ selfInfo.country_code }} {{ selfInfo.bind_phone }}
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
      </UiPopover>
    </UiSpace>
  </div>

  <LazyResetPasswordModal v-if="resetPasswordModalVisible" v-model:open="resetPasswordModalVisible" />
  <LazyBindingPhone v-if="bindingPhoneModalVisible" v-model:open="bindingPhoneModalVisible" />
  <LazyDeleteAccount v-if="deleteAccountModalVisible" v-model:open="deleteAccountModalVisible" />
</template>

<style scoped>
.navbar {
  padding: 14px 35px 14px 14px;
}

.navbar-menu {
  display: none;
}

.navbar-meta {
  display: flex;
  gap: 8px;
  align-items: center;
}

.navbar-desktop {
  display: flex;
  gap: 24px;
  align-items: center;
}

@media (max-width: 767.98px) {
  .navbar {
    padding: calc(8px + env(safe-area-inset-top)) 12px 8px;
  }

  .navbar-menu {
    display: block;
  }

  .navbar-meta,
  .navbar-desktop {
    display: none;
  }
}
</style>
