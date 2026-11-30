<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

const route = useRoute()
const { t } = useI18n()

const tabs = computed(() => [
  {
    to: '/contact/org',
    label: t('home'),
    icon: 'i-carbon-home',
    active: route.path === '/contact/org',
  },
  {
    to: '/contact/member',
    label: t('menu.contact'),
    icon: 'i-carbon-user-multiple',
    active: route.path.startsWith('/contact') && route.path !== '/contact/org',
  },
  {
    to: '/workbench/message',
    label: t('submenu.chat'),
    icon: 'i-carbon-chat',
    active: route.path.startsWith('/workbench/message') || route.path.startsWith('/message'),
  },
  {
    to: '/workbench/application',
    label: t('menu.workbench'),
    icon: 'i-carbon-apps',
    active: route.path.startsWith('/workbench') && !route.path.startsWith('/workbench/message'),
  },
])
</script>

<template>
  <nav class="mobile-tabbar" aria-label="Main navigation">
    <RouterLink
      v-for="tab in tabs" :key="tab.to"
      :to="tab.to"
      class="mobile-tabbar-item"
      :class="{ 'is-active': tab.active }"
      :aria-current="tab.active ? 'page' : undefined"
    >
      <i :class="tab.icon" />
      <span>{{ tab.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.mobile-tabbar {
  display: none;
}

.mobile-tabbar-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: center;
  justify-content: center;
  min-height: 52px;
  color: var(--ui-color-text-3);
  font-size: 11px;
  text-decoration: none;
}

.mobile-tabbar-item i {
  font-size: 20px;
}

.mobile-tabbar-item.is-active {
  color: var(--ui-color-primary);
}

@media (max-width: 767.98px) {
  .mobile-tabbar {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    min-height: calc(56px + env(safe-area-inset-bottom));
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--ui-color-bg-1);
    border-top: 1px solid var(--ui-color-border-2);
  }
}
</style>
