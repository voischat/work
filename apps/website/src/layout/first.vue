<script lang="ts" setup>
import { useI18n } from 'vue-i18n'
import Footer from '~/components/footer/index.vue'
import LoginBanner from '~/components/login-banner/index.vue'
import { useWeilaFetch } from '~/composables/useWeilaFetch'

const { t } = useI18n()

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
</script>

<template>
  <div class="container" relative>
    <UiSpace class="login-links" fixed right-4 top-4 z-10>
      <UiLink href="https://docs-weila-work.pages.dev" target="_blank" rel="noopener noreferrer">
        {{ t('online-docs') }}
      </UiLink>
      <span v-mid text-neutral-300 class="max-md:hidden">|</span>
      <UiLink :href="webGuideUrl" class="max-md:hidden">
        {{ t('web-guide') }}
      </UiLink>
      <span v-mid text-neutral-300 class="max-md:hidden">|</span>
      <UiLink :href="appGuideUrl" class="max-md:hidden">
        {{ t('app-guide') }}
      </UiLink>
    </UiSpace>
    <div class="logo">
      <img
        alt="logo"
        src="//p3-armor.byteimg.com/tos-cn-i-49unhts6dw/dfdba5317c0c20ce20e64fac803d52bc.svg~tplv-49unhts6dw-image.image"
      >
      <div class="logo-text">
        {{ t('project.name') }}
      </div>
    </div>
    <LoginBanner class="max-md:hidden" />
    <div class="content">
      <div class="content-inner">
        <RouterView />
      </div>
      <div class="footer">
        <Footer />
      </div>
    </div>
  </div>
</template>

<style lang="less" scoped>
.container {
  display: flex;
  height: 100vh;

  .content {
    position: relative;
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    padding-bottom: 40px;
  }

  .footer {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 100%;
  }
}

.logo {
  position: fixed;
  top: 24px;
  left: 22px;
  z-index: 1;
  display: inline-flex;
  align-items: center;

  &-text {
    margin-right: 4px;
    margin-left: 4px;
    color: var(--ui-color-fill-1);
    font-size: 20px;
  }
}
</style>

<style lang="less" scoped>
@media (max-width: 767.98px) {
  .container {
    display: block;
    height: auto;
    min-height: 100dvh;
    overflow-y: auto;
  }

  .content {
    min-height: 100dvh;
    box-sizing: border-box;
    padding: 72px 16px 80px;
  }

  .content-inner {
    width: 100%;
  }

  .logo {
    top: calc(12px + env(safe-area-inset-top));
    left: 12px;

    &-text {
      color: var(--ui-color-text-1);
      font-size: 16px;
    }

    img {
      width: 28px;
      height: 28px;
    }
  }

  .login-links {
    top: calc(14px + env(safe-area-inset-top));
    right: 12px;
    font-size: 12px;
  }
}
</style>
