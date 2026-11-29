<script setup lang="ts">
</script>

<template>
  <div class="ui-list-item">
    <slot />
  </div>
</template>

<style scoped>
.ui-list-item {
  display: flex;
  justify-content: space-between;
  box-sizing: border-box;
  width: 100%;
  overflow: hidden;
}
</style>
