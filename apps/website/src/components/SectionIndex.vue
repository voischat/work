<script lang="ts">
export interface SectionLink {
  to: string
  label: string
  icon: string
}
</script>

<script setup lang="ts">
defineProps<{
  links: SectionLink[]
}>()
</script>

<template>
  <div class="section-index">
    <RouterLink
      v-for="link in links"
      :key="link.to"
      :to="link.to"
      class="section-index-card"
    >
      <i :class="link.icon" class="section-index-icon" />
      <span class="section-index-label">{{ link.label }}</span>
    </RouterLink>
  </div>
</template>

<style scoped>
.section-index {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  max-width: 640px;
}

.section-index-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: flex-start;
  min-height: 108px;
  padding: 16px;
  color: var(--ui-color-text-1);
  text-decoration: none;
  background: var(--ui-color-bg-2);
  border: 1px solid var(--ui-color-border-2);
  border-radius: var(--ui-radius-md);
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.section-index-card:hover {
  background: var(--ui-color-fill-1);
  border-color: var(--ui-color-border-3);
}

.section-index-card:active {
  border-color: var(--ui-color-primary);
}

.section-index-card:focus-visible {
  outline: 2px solid var(--ui-color-primary);
  outline-offset: 1px;
}

.section-index-icon {
  color: var(--ui-color-primary);
  font-size: 28px;
  line-height: 1;
}

.section-index-label {
  font-size: 15px;
  font-weight: 500;
  line-height: 22px;
}
</style>
