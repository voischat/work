<script setup lang="ts">
withDefaults(defineProps<{
  title: string
  showBack?: boolean
}>(), {
  showBack: true,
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
    <div class="ui-page-header-content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.ui-page-header {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px 0;
}

.ui-page-header-breadcrumb {
  padding: 0 20px 0 24px;
  margin-bottom: 4px;
}

.ui-page-header-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 30px;
  padding: 0 20px 0 24px;
  line-height: 28px;
}

.ui-page-header-main {
  display: flex;
  align-items: center;
  min-height: 30px;
}

.ui-page-header-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 30px;
  margin-right: 8px;
  margin-left: -4px;
  color: var(--ui-color-text-2);
  cursor: pointer;
}

.ui-page-header-back:hover {
  color: var(--ui-color-text-1);
}

.ui-page-header-title {
  overflow: hidden;
  color: var(--ui-color-text-1);
  font-size: 20px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ui-page-header-content {
  flex: 1;
  padding: 20px 32px;
  margin-top: 12px;
  border-top: 1px solid var(--ui-color-border-2);
}

@media (max-width: 767.98px) {
  .ui-page-header {
    padding: 8px 0;
  }

  .ui-page-header-breadcrumb {
    padding: 0 16px;
    margin-bottom: 2px;
  }

  .ui-page-header-header {
    min-height: 32px;
    padding: 0 16px;
  }

  .ui-page-header-title {
    font-size: 18px;
  }

  .ui-page-header-content {
    padding: 12px 16px;
    margin-top: 8px;
  }
}
</style>
