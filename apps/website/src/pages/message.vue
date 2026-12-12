<script setup lang="ts">
import type { Corp } from '~/types'
import { UseImage } from '@vueuse/components'
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useWeilaFetch } from '~/composables/useWeilaFetch'

definePage({
  meta: {
    name: 'menu.message',
  },
})

interface GroupModel {
  id: number
  name: string
  avatar: string
  creator: number
  type: number
  user_count: number
  member_version: number
  burst_mode: number
  shutup: number
  created: number
}

const route = useRoute('/message/[group_id]-[group_name]')

const { data: corp } = useWeilaFetch<Corp>('corp/org/get-my-org')

const { data: groups } = useWeilaFetch<GroupModel[]>('/corp/web/group-getall', {
  body: () => ({
    org_num: String(corp.value!.num),
  }),
  version: 'v1',
  pick: ['groups'],
}, {
  enabled: computed(() => Boolean(corp.value)),
})
</script>

<template>
  <div h-full flex>
    <section relative h-full w80 p2 bg-base>
      <UiEmpty v-if="!groups?.length" absolute position-center />
      <RouterLink
        v-for="group in groups" :key="group.id" :to="`/message/${group.id}-${group.name}`"
        class="flex items-center gap-2 list-btn" :class="route.params.group_id && group.id === Number(route.params.group_id)
          ? 'bg-[var(--ui-color-fill-2)]'
          : ''
        "
      >
        <UseImage :src="group.avatar" class="mr-4 h-12 w-12 rounded-full">
          <template #loading>
            <div class="mr-4 h-12 w-12 animate-pulse rounded-full bg-[var(--ui-color-fill-3)]" />
          </template>
          <template #error>
            <div class="mr-4 h-12 w-12 flex items-center justify-center rounded-full bg-[var(--ui-color-fill-4)]">
              <span class="text-xs text-[var(--ui-color-text-3)]">{{ $t('error') }}</span>
            </div>
          </template>
        </UseImage>
        <span
          :class="route.params.group_id && group.id === Number(route.params.group_id)
            ? 'color-primary '
            : ''
          "
        >{{ group.name }}</span>
      </RouterLink>
    </section>
    <section relative h-full w-full>
      <RouterView />
    </section>
  </div>
</template>
