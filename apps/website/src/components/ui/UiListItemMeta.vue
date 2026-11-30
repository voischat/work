<script setup lang="ts">
</script>

<template>
  <div class="ui-list-item-meta">
    <div v-if="$slots.avatar" class="ui-list-item-meta-avatar">
      <slot name="avatar" />
    </div>
    <div class="ui-list-item-meta-content">
      <div v-if="$slots.title" class="ui-list-item-meta-title">
        <slot name="title" />
      </div>
      <div v-if="$slots.description" class="ui-list-item-meta-description">
        <slot name="description" />
      </div>
    </div>
  </div>
</template>
