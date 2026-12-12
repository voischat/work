<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <p mt1 max-w-40vw w-fit break-words rounded p4 class="text-[var(--ui-color-text-3)]">
    [{{ t('message.not-support') }}]
  </p>
</template>
