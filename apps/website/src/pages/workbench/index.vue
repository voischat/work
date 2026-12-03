<script setup lang="ts">
import type { SectionLink } from '~/components/SectionIndex.vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSelfInfoStore } from '~/stores/selfInfo'

const { t } = useI18n()
const selfInfoStore = useSelfInfoStore()

const links = computed<SectionLink[]>(() => {
  const items: SectionLink[] = [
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
  ]

  if (selfInfoStore.isOwner) {
    items.push({
      to: '/workbench/simcard',
      label: t('submenu.simcard'),
      icon: 'i-carbon-sim-card',
    })
  }

  return items
})
</script>

<template>
  <UiPageHeader :show-back="false" :title="$t('menu.workbench')">
    <SectionIndex :links="links" />
  </UiPageHeader>
</template>
