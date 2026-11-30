<template>
  <div class="table-actions-desktop">
    <slot />
  </div>
  <div class="table-actions-mobile">
    <slot name="mobile" />
  </div>
</template>

<style scoped>
.table-actions-desktop {
  display: block;
}

.table-actions-mobile {
  display: none;
}

@media (max-width: 767.98px) {
  .table-actions-desktop {
    display: none;
  }

  .table-actions-mobile {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .table-actions-mobile :deep(.ui-btn) {
    flex: none;
    padding: 0 8px;
  }

  .table-actions-mobile :deep(.ui-btn-label) {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
}
</style>
