<script setup lang="ts">
import type { OrgTreeSelectedItem } from '~/components/orgTreeSelection'
import { ElAmap, ElAmapLayerSatellite } from '@vuemap/vue-amap'
import { ElAmapLoca, ElAmapLocaLine } from '@vuemap/vue-amap-loca'
import { useRouteQuery } from '@vueuse/router'
import dayjs from 'dayjs'
import { computed, shallowRef, triggerRef, watch } from 'vue'

import { useI18n } from 'vue-i18n'
import MapStatusCapsule from '~/components/MapStatusCapsule.vue'
import { toast } from '~/components/ui/toast'
import { useMapInteraction } from '~/composables/useMapInteraction'
import { useUserTrack } from '~/composables/useTrackData'
import { $inspect } from '~/utils/inspect'
import { requestErrorMessage } from '~/utils/requestError'
import '~/utils/ensureAMap'

definePage({
  path: '/workbench/user-track',
  name: '/workbench/user-track',
  meta: {
    name: 'submenu.user-track',
  },
})

const { t } = useI18n()

const selectedOrgItems = shallowRef<OrgTreeSelectedItem[]>([])
const selectedUserKeys = computed(() => String(selectedOrgItems.value[0]?.id ?? ''))
const selectedDate = useRouteQuery('date', new Date().toISOString().split('T')[0])
const satelliteVisible = shallowRef(false)
const pickerOpen = shallowRef(false)
const selectedLabel = computed(() => {
  const item = selectedOrgItems.value[0]
  return item?.member.name || item?.member.user_num || ''
})

watch(selectedOrgItems, (items) => {
  if (pickerOpen.value && items.length)
    pickerOpen.value = false
})
const capsuleRef = shallowRef<InstanceType<typeof MapStatusCapsule>>()

const {
  tracks,
  trackFeatureCollection,
  refetch,
  isPending,
  isFetching,
  isError,
  error,
} = useUserTrack(selectedUserKeys, selectedDate)
const errorMessage = computed(() => error.value
  ? requestErrorMessage(error.value)
  : undefined)

async function refreshTracks() {
  const result = await refetch()
  if (!result.isError)
    toast.success(t('message.refresh-success'))
}
const {
  trackVisible,
  zoom,
  center,
  map,
  markers,
  selectedMarker,
  layerStyle,
} = useMapInteraction(tracks)

const trackFields = [
  {
    key: 'created',
    label: t('time'),
    formatter: (v: number) => new Date(v * 1000).toLocaleString(),
  },
  {
    key: 'lng',
    label: t('longitude'),
    formatter: (v: number) => v.toFixed(6),
  },
  {
    key: 'lat',
    label: t('latitude'),
    formatter: (v: number) => v.toFixed(6),
  },
]

function handleTrackClick(item: any, index: number) {
  const marker = markers.value[index]
  if (marker) {
    selectedMarker.value = marker
    triggerRef(selectedMarker)
  }
}

const fetchState = computed(() => {
  if (!selectedOrgItems.value.length || !selectedDate.value)
    return 'idle'
  if (isError.value)
    return 'error'
  if (isPending.value || isFetching.value)
    return 'loading'
  if (!tracks.value?.length)
    return 'empty'
  return 'success'
})

const latestDate = computed(() => {
  if (!tracks.value?.length)
    return undefined
  const latest = Math.max(...tracks.value.map(t => t.created))
  return new Date(latest * 1000).toLocaleString()
})

const canFetch = computed(() => !!selectedOrgItems.value.length && !!selectedDate.value)

$inspect(trackFeatureCollection)

function onFocusAllMarkers() {
  map.value?.setFitView(markers.value)
}

watch(map, (m) => {
  if (!m)
    return
  const onInteract = () => capsuleRef.value?.flashMessage()
  m.on('mapmove', onInteract)
  m.on('zoomchange', onInteract)
}, { once: true })
</script>

<template>
  <UiPageHeader :title="$t($route.meta.name || '')" flush @back="$router.back">
    <div class="track-layout flex h-full min-h-0">
      <div class="track-toolbar md:hidden">
        <UiDatePicker v-model="selectedDate" class="min-w-0 flex-1" :disabled-date="(current: any) => dayjs(current).isAfter(dayjs())" />
        <UiButton variant="outline" class="track-picker-trigger" @click="pickerOpen = true">
          <template #icon>
            <i class="i-carbon-user" />
          </template>
          <span class="truncate">{{ selectedLabel || t('select-member') }}</span>
        </UiButton>
      </div>
      <aside class="track-aside min-h-0 shrink-0 flex-col border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-1)]">
        <div class="border-b border-[var(--ui-color-border-1)] p-4">
          <div class="mb-3 text-base font-medium">
            {{ t('user-track') }}
          </div>
          <div class="flex gap-2">
            <UiDatePicker v-model="selectedDate" class="min-w-0 flex-1" :disabled-date="(current: any) => dayjs(current).isAfter(dayjs())" />
          </div>
        </div>
        <div class="min-h-0 flex-1 overflow-y-auto">
          <OrgTree v-model:selected="selectedOrgItems" select-mode="solo" />
        </div>
      </aside>
      <div min-w-0 flex-1 of-hidden relative>
        <MapStatusCapsule
          ref="capsuleRef"
          :state="fetchState"
          :date="latestDate"
          :error-message="errorMessage"
          :items="tracks"
          :fields="trackFields"
          :can-fetch="canFetch"
          @focus="onFocusAllMarkers"
          @refresh="refreshTracks"
          @item-click="handleTrackClick"
        />

        <ElAmap :center="center" :zoom="zoom" relative h-full w-full @init="(m) => map = m">
          <ElAmapLayerSatellite :visible="satelliteVisible" />

          <ElAmapLoca>
            <ElAmapLocaLine :visible="trackVisible" :source-data="trackFeatureCollection" :layer-style="layerStyle" />
          </ElAmapLoca>

          <MapTypeSwitcher v-model="satelliteVisible" />
        </ElAmap>
      </div>

      <Teleport to="body">
        <div v-if="pickerOpen" class="track-picker-root">
          <header class="track-picker-header">
            <span class="track-picker-title">{{ t('select-member') }}</span>
            <button type="button" class="track-picker-close" @click="pickerOpen = false">
              <i class="i-carbon-close" />
            </button>
          </header>
          <div class="track-picker-body">
            <OrgTree v-model:selected="selectedOrgItems" select-mode="solo" />
          </div>
        </div>
      </Teleport>
    </div>
  </UiPageHeader>
</template>

<style scoped>
.track-layout {
  flex-direction: column;
}

.track-aside {
  display: none;
}

.track-toolbar {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  padding: 10px 12px;
  background: var(--ui-color-bg-1);
  border-bottom: 1px solid var(--ui-color-border-2);
}

.track-picker-trigger {
  flex: none;
  max-width: 46%;
}

.track-picker-root {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  flex-direction: column;
  background: var(--ui-color-bg-1);
}

.track-picker-header {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  height: calc(52px + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) 12px 0 16px;
  border-bottom: 1px solid var(--ui-color-border-2);
}

.track-picker-title {
  color: var(--ui-color-text-1);
  font-size: 16px;
  font-weight: 600;
}

.track-picker-close {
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
}

.track-picker-body {
  flex: 1;
  min-height: 0;
  padding: 8px;
  overflow-y: auto;
}

@media (min-width: 768px) {
  .track-layout {
    flex-direction: row;
  }

  .track-aside {
    display: flex;
    flex-direction: column;
    width: 344px;
    border-right: 1px solid var(--ui-color-border-2);
  }

  .track-toolbar {
    display: none;
  }
}
</style>
