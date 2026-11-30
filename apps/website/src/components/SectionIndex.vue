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
      <i class="section-index-icon" :class="[link.icon]" />
      <span class="section-index-label">{{ link.label }}</span>
    </RouterLink>
  </div>
</template>
