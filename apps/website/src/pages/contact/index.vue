<script setup lang="ts">
import type { SectionLink } from '~/components/SectionIndex.vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const links = computed<SectionLink[]>(() => [
  {
    to: '/contact/dept',
    label: t('submenu.dept-manage'),
    icon: 'i-carbon-tree-view',
  },
  {
    to: '/contact/group',
    label: t('submenu.group-manage'),
    icon: 'i-carbon-group',
  },
  {
    to: '/contact/member',
    label: t('submenu.member-manage'),
    icon: 'i-carbon-user-multiple',
  },
  {
    to: '/contact/legal',
    label: t('org.auth'),
    icon: 'i-carbon-certificate',
  },
])
</script>

<template>
  <UiPageHeader :show-back="false" :title="$t('menu.contact')">
    <SectionIndex :links="links" />
  </UiPageHeader>
</template>
