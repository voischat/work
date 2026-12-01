<script setup lang="ts">
import type { CSSProperties } from 'vue'

withDefaults(defineProps<{
  headerStyle?: CSSProperties
}>(), {
  headerStyle: undefined,
})
</script>

<template>
  <div class="ui-card">
    <div v-if="$slots.title || $slots.extra" class="ui-card-header" :style="headerStyle">
      <div class="ui-card-title min-w-0 md:flex-1" :class="{ 'max-md:basis-full': $slots.extra }">
        <slot name="title" />
      </div>
      <div v-if="$slots.extra" class="ui-card-extra max-md:ml-auto">
        <slot name="extra" />
      </div>
    </div>
    <div class="ui-card-body">
      <slot />
    </div>
  </div>
</template>
