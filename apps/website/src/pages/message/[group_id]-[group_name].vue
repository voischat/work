<script setup lang="ts">
import { useInfiniteQuery } from '@tanstack/vue-query'
import { useScroll } from '@vueuse/core'

import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import MessageFileContent from '~/components/MessageFileContent.vue'
import MessageLocationContent from '~/components/MessageLocationContent.vue'
import MessagePictureContent from '~/components/MessagePictureContent.vue'
import MessageRevokeContent from '~/components/MessageRevokeContent.vue'
import MessageTextContent from '~/components/MessageTextContent.vue'
import MessageUnsupportedContent from '~/components/MessageUnsupportedContent.vue'
import MessageVideoContent from '~/components/MessageVideoContent.vue'
import MessageVoiceContent from '~/components/MessageVoiceContent.vue'
import { fetchWeilaV1Query } from '~/composables/useWeilaFetch'
import { $inspect } from '~/utils/inspect'

enum MessageType {
  Text,
  Picture,
  Video,
  Voice,
  File,
  _,
  Location,
  Revoke,
  Unsupported = 255,
}

const messageTypeComponentMap = {
  [MessageType.Text]: MessageTextContent,
  [MessageType.Picture]: MessagePictureContent,
  [MessageType.Video]: MessageVideoContent,
  [MessageType.Voice]: MessageVoiceContent,
  [MessageType.File]: MessageFileContent,
  [MessageType.Location]: MessageLocationContent,
  [MessageType.Revoke]: MessageRevokeContent,
  [MessageType.Unsupported]: MessageUnsupportedContent,
}

const route = useRoute('/message/[group_id]-[group_name]')

const messageContainerEl = useTemplateRef('messageContainerEl')
const { arrivedState } = useScroll(messageContainerEl)

function getToday() {
  return new Date().toISOString().split('T')[0]
}

const date = shallowRef(getToday())

const { data, fetchNextPage } = useInfiniteQuery({
  enabled: computed(() => Boolean(date.value)),
  initialPageParam: 0,
  queryKey: ['/corp/web/message-get-group-history-message', date, route.params.group_id],
  queryFn: async ({ pageParam = 0 }) => {
    const res = await fetchWeilaV1Query<any>('/corp/web/message-get-group-history-message', {
      body: {
        group_id: Number(route.params.group_id),
        msg_id: pageParam,
        msg_count: 20,
        date: date.value,
      },
    })

    return { messages: res.messages, users: res.users }
  },
  getNextPageParam: (lastPage) => {
    if (lastPage.messages.length < 20)
      return undefined

    return Math.min(...lastPage.messages.map((i: any) => i.msg_id))
  },
})

const users = computed<Record<string, any['data']['users'][number]>>(() =>
  Object.fromEntries((data.value?.pages ?? []).flatMap(page => page.users.map((user: any) => [user.user_id, user]))),
)

watch(arrivedState, ({ top }) => {
  if (top)
    fetchNextPage()
})

$inspect(data)
</script>

<template>
  <UiPageHeader :title="route.params.group_name" @back="$router.back">
    <template #extra>
      <UiDatePicker v-model="date" />
    </template>
    <div relative of-scroll h-full>
      <UiEmpty v-if="!data?.pages.length || !Object.keys(users).length" absolute position-center />
      <ul
        v-else
        ref="messageContainerEl" relative flex grow-1 flex-col flex-col-reverse of-scroll overflow-y-auto
        scroll-smooth p-4 space-y-4
        class="bg-[var(--ui-color-fill-2)]"
      >
        <template v-for="page in data?.pages">
          <li v-for="message in page.messages" id="message-list" :key="message.msg_id" flex gap1 p-3>
            <section>
              <UiAvatar :src="users[message.user_id]?.avatar">
                <i class="i-carbon-user" />
              </UiAvatar>
            </section>
            <section>
              <div class="text-[var(--ui-color-text-3)]">
                <div space-x-2>
                  <span>
                    {{ users[message.user_id]?.name }}({{ users[message.user_id]?.user_num }})
                  </span>
                  <span>
                    {{ new Date(message.created * 1000).toLocaleString() }}
                  </span>
                </div>
              </div>

              <div class="content">
                <!-- @vue-expect-error type error -->
                <component :is="messageTypeComponentMap[message.type] || MessageUnsupportedContent" :content="message.content" />
              </div>
            </section>
          </li>
        </template>

        <UiBackTop target-container="#message-list" absolute :visible-height="0" />
      </ul>
    </div>
  </UiPageHeader>
</template>

<style scoped>
.content > * {
  --uno: bg-[var(--ui-color-bg-1)] dark:bg-[var(--ui-color-bg-2)] op85 hover-op100;
}
</style>
