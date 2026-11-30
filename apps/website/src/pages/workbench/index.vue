<script setup lang="ts">
import type { SectionLink } from '~/components/SectionIndex.vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const links = computed<SectionLink[]>(() => [
  {
    to: '/workbench/application',
    label: t('submenu.application'),
    icon: 'i-carbon-apps',
  },
  {
    to: '/workbench/message',
    label: t('submenu.chat'),
    icon: 'i-carbon-chat',
  },
  {
    to: '/workbench/realtime-location',
    label: t('submenu.realtime-location'),
    icon: 'i-carbon-location',
  },
  {
    to: '/workbench/user-track',
    label: t('submenu.user-track'),
    icon: 'i-carbon-map',
  },
])
</script>

<template>
  <UiPageHeader :show-back="false" :title="$t('menu.workbench')">
    <SectionIndex :links="links" />
  </UiPageHeader>
</template>
