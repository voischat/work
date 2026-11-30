<script setup lang="ts">
withDefaults(defineProps<{
  title: string
  showBack?: boolean
  flush?: boolean
}>(), {
  showBack: true,
  flush: false,
})

const emit = defineEmits<{
  back: []
}>()
</script>

<template>
  <div class="ui-page-header">
    <div v-if="$slots.breadcrumb" class="ui-page-header-breadcrumb">
      <slot name="breadcrumb" />
    </div>
    <div class="ui-page-header-header">
      <div class="ui-page-header-main">
        <span v-if="showBack" class="ui-page-header-back" @click="emit('back')">
          <i class="i-carbon-chevron-left" />
        </span>
        <div class="ui-page-header-title">
          {{ title }}
        </div>
      </div>
      <div v-if="$slots.extra" class="ui-page-header-extra">
        <slot name="extra" />
      </div>
    </div>
    <div class="ui-page-header-content" :class="flush && '!p-0'">
      <slot />
    </div>
  </div>
</template>
