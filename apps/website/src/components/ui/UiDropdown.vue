<script setup lang="ts">
import { provide, shallowRef } from 'vue'
import { dropdownKey } from './dropdown'
import UiTrigger from './UiTrigger.vue'

const props = withDefaults(defineProps<{
  trigger?: 'hover' | 'click'
  position?: 'br' | 'bl' | 'bottom' | 'top'
  hideOnSelect?: boolean
  popupMaxHeight?: boolean
}>(), {
  trigger: 'click',
  position: 'bl',
  hideOnSelect: true,
  popupMaxHeight: true,
})

const open = shallowRef(false)

function close() {
  open.value = false
}

provide(dropdownKey, { close, hideOnSelect: props.hideOnSelect })

function onPanelClick() {
  if (props.hideOnSelect)
    close()
}
</script>

<template>
  <UiTrigger
    v-model:popup-visible="open"
    :trigger="trigger"
    :position="position"
    :popup-translate="[0, 8]"
  >
    <slot />
    <template #content>
      <div
        class="ui-dropdown"
        :class="{ 'ui-dropdown-scroll': popupMaxHeight }"
        @click="onPanelClick"
      >
        <slot name="content" />
      </div>
    </template>
  </UiTrigger>
</template>

<style scoped>
.ui-dropdown {
  box-sizing: border-box;
  min-width: 100px;
  padding: 4px 0;
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-fill-3);
  border-radius: var(--ui-radius-md);
  box-shadow: 0 4px 10px rgb(0 0 0 / 10%);
}

.ui-dropdown-scroll {
  max-height: 260px;
  overflow-y: auto;
}
</style>
