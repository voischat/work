<script setup lang="ts">
withDefaults(defineProps<{
  direction?: 'horizontal' | 'vertical'
}>(), {
  direction: 'horizontal',
})
</script>

<template>
  <div class="ui-button-group" :class="direction === 'vertical' ? 'ui-button-group-vertical' : 'ui-button-group-horizontal'">
    <slot />
  </div>
</template>
