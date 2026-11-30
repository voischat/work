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
    to: '/contact',
    label: t('menu.contact'),
    icon: 'i-carbon-user-multiple',
    active: route.path.startsWith('/contact') && route.path !== '/contact/org',
  },
  {
    to: '/workbench',
    label: t('menu.workbench'),
    icon: 'i-carbon-apps',
    active: route.path.startsWith('/workbench') || route.path.startsWith('/message'),
  },
])
</script>

<template>
  <nav class="mobile-tabbar" aria-label="Main navigation">
    <RouterLink
      v-for="tab in tabs" :key="tab.to"
      :to="tab.to"
      class="mobile-tabbar-item"
      :class="tab.active ? 'text-primary' : 'text-[var(--ui-color-text-3)]'"
      :aria-current="tab.active ? 'page' : undefined"
    >
      <i class="mobile-tabbar-icon" :class="[tab.icon]" />
      <span>{{ tab.label }}</span>
    </RouterLink>
  </nav>
</template>
