<script setup lang="ts">
</script>

<template>
  <nav class="ui-breadcrumb">
    <slot />
  </nav>
</template>

<style scoped>
.ui-breadcrumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  font-size: 14px;
  line-height: 22px;
}
</style>
