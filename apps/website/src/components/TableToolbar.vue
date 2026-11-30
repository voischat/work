<template>
  <div class="table-toolbar">
    <div class="table-toolbar-actions">
      <slot name="actions" />
    </div>
    <div class="table-toolbar-search">
      <slot name="search" />
    </div>
  </div>
</template>

<style scoped>
.table-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
}

.table-toolbar-actions {
  display: flex;
  flex: none;
  gap: 8px;
}

.table-toolbar-search {
  flex: 1;
  min-width: 0;
}

@media (max-width: 767.98px) {
  .table-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .table-toolbar-actions {
    width: 100%;
  }

  .table-toolbar-actions > :deep(*) {
    flex: 1;
  }

  .table-toolbar-actions :deep(.ui-btn) {
    width: 100%;
  }

  .table-toolbar-search {
    flex: none;
    width: 100%;
    height: 36px;
  }

  .table-toolbar-search :deep(.ui-input) {
    height: 36px;
  }
}
</style>
