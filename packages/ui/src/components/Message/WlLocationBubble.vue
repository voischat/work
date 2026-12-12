<script setup lang="ts">
import type { WL_LocationMsgData, WL_IDbUserInfo } from '@vois/weila-sdk-core'
import { isValidLocation } from '../../utils'

export interface WlLocationBubbleProps {
  msg: WL_LocationMsgData
  isSelf?: boolean
  sender?: WL_IDbUserInfo
}

const props = withDefaults(defineProps<WlLocationBubbleProps>(), {
  isSelf: false,
})

const emit = defineEmits<{
  (
    e: 'click',
    location: { latitude: number; longitude: number; name: string; address: string },
  ): void
}>()

function handleClick() {
  const location = {
    latitude: props.msg.location.latitude,
    longitude: props.msg.location.longitude,
    name: props.msg.location.name || '',
    address: props.msg.location.address || '',
  }
  if (isValidLocation(location)) {
    emit('click', location)
  }
}
</script>

<template>
  <div
    class="max-w-[240px] rounded-xl overflow-hidden cursor-pointer"
    :class="isSelf ? 'bg-(--wl-accent)' : 'bg-(--wl-surface)'"
    @click="handleClick"
  >
    <img
      v-if="msg.location.mapUrl"
      :src="msg.location.mapUrl"
      class="w-full h-[120px] object-cover"
      alt="location"
    />
    <div class="px-3 py-2">
      <div
        v-if="msg.location.name"
        class="text-sm font-medium truncate"
        :class="isSelf ? 'text-(--wl-on-accent)' : 'text-(--wl-text)'"
      >
        {{ msg.location.name }}
      </div>
      <div
        v-if="msg.location.address"
        class="text-xs truncate"
        :class="isSelf ? 'text-(--wl-accent-soft)' : 'text-(--wl-text-secondary)'"
      >
        {{ msg.location.address }}
      </div>
    </div>
  </div>
</template>
