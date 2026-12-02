<script setup lang="ts">
import type { Legal } from '~/types/api'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWeilaFetch } from '~/composables/useWeilaFetch'
import { useSelfInfoStore } from '~/stores/selfInfo'

const { t } = useI18n()

const isOwner = computed(() => storeToRefs(useSelfInfoStore()).isOwner.value)

const { data: legal } = useWeilaFetch<Legal>('corp/legal/get-legal', {}, {
  enabled: isOwner,
})
</script>

<template>
  <UiTag v-if="legal?.state === 8" color="green">
    <template #icon>
      <i class="i-carbon-checkmark-filled" />
    </template>
    {{ $t('adt', [legal.category === 0 ? t('org.enterprise') : t('org.personal')]) }}
  </UiTag>
  <UiTag v-else-if="legal?.state === 9" color="orange">
    {{ $t('org.auth-failed') }}
  </UiTag>
  <UiTag v-else color="orange">
    {{ $t('org.unauth') }}
  </UiTag>
</template>
