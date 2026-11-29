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

<style scoped>
.ui-list-item-meta {
  display: flex;
  align-items: center;
  padding: 4px 0;
}

.ui-list-item-meta-avatar {
  display: flex;
  margin-right: 12px;
}

.ui-list-item-meta-content {
  flex: 1;
  min-width: 0;
}

.ui-list-item-meta-title {
  color: var(--ui-color-text-1);
  font-size: 14px;
}

.ui-list-item-meta-description {
  margin-top: 2px;
  color: var(--ui-color-text-3);
  font-size: 12px;
}
</style>
