<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'

const sidebarCollapsed = shallowRef(false)
const drawerOpen = shallowRef(false)
const route = useRoute()

watch(() => route.fullPath, () => {
  drawerOpen.value = false
})
</script>

<template>
  <div class="app-shell" h-full>
    <div>
      <Navbar show-menu @toggle-menu="drawerOpen = !drawerOpen" />
    </div>
    <div flex of-hidden relative>
      <div
        :class="sidebarCollapsed ? 'w-0 border-r-0' : 'w-[200px] border-r border-[var(--ui-color-border-2)]'"
        class="app-sidebar transition-all duration-300 overflow-hidden shrink-0"
      >
        <SideBar />
      </div>
      <div class="app-content" flex-1 of-auto>
        <router-view />
      </div>
      <UiButton
        :class="sidebarCollapsed ? 'left-0' : 'left-[199px]'"
        class="sidebar-toggle absolute top-1/2 -translate-y-1/2 z-50 transition-all duration-300"
        size="small"
        @click="sidebarCollapsed = !sidebarCollapsed"
      >
        <template #icon>
          <i v-if="sidebarCollapsed" class="i-carbon-chevron-right" />
          <i v-else class="i-carbon-chevron-left" />
        </template>
      </UiButton>
    </div>
    <MobileTabBar />

    <Teleport to="body">
      <Transition name="drawer-fade">
        <div v-if="drawerOpen" class="drawer-root">
          <div class="drawer-mask" @click="drawerOpen = false" />
          <aside class="drawer-panel">
            <div class="drawer-header">
              <span class="drawer-title">
                {{ $t('project.name') }}
              </span>
              <button type="button" class="drawer-close" @click="drawerOpen = false">
                <i class="i-carbon-close" />
              </button>
            </div>
            <div class="drawer-body">
              <SideBar />
            </div>
          </aside>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.app-shell {
  display: grid;
  grid-template-rows: min-content minmax(0, 1fr);
  height: 100%;
}

@media (max-width: 767.98px) {
  .app-shell {
    grid-template-rows: min-content minmax(0, 1fr) auto;
  }
}

.sidebar-toggle {
  width: 24px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--ui-color-border-3);
  border-left: 0;
  border-radius: 0 16px 16px 0;
  background: var(--ui-color-bg-2);
  box-shadow: none;
}

.drawer-root {
  position: fixed;
  inset: 0;
  z-index: 1200;
}

.drawer-mask {
  position: absolute;
  inset: 0;
  background: rgb(29 33 41 / 45%);
}

.drawer-panel {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  width: 82vw;
  width: min(280px, 82vw);
  background: var(--ui-color-bg-1);
  box-shadow: 4px 0 16px rgb(0 0 0 / 12%);
}

.drawer-header {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  height: calc(56px + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) 12px 0 16px;
  border-bottom: 1px solid var(--ui-color-border-2);
}

.drawer-title {
  overflow: hidden;
  color: var(--ui-color-text-1);
  font-size: 16px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.drawer-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  color: var(--ui-color-text-2);
  font-size: 18px;
  background: none;
  border: 0;
  border-radius: var(--ui-radius-circle);
  cursor: pointer;
}

.drawer-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.drawer-fade-enter-active,
.drawer-fade-leave-active {
  transition: opacity 0.2s ease;
}

.drawer-fade-enter-active .drawer-panel,
.drawer-fade-leave-active .drawer-panel {
  transition: transform 0.2s ease;
}

.drawer-fade-enter-from,
.drawer-fade-leave-to {
  opacity: 0;
}

.drawer-fade-enter-from .drawer-panel,
.drawer-fade-leave-to .drawer-panel {
  transform: translateX(-100%);
}

@media (max-width: 767.98px) {
  .app-sidebar,
  .sidebar-toggle {
    display: none;
  }
}
</style>
