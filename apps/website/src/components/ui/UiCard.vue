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
      <div class="ui-card-title flex-1 min-w-0" :class="{ 'max-md:basis-full': $slots.extra }">
        <slot name="title" />
      </div>
      <div v-if="$slots.extra" class="ui-card-extra">
        <slot name="extra" />
      </div>
    </div>
    <div class="ui-card-body">
      <slot />
    </div>
  </div>
</template>
