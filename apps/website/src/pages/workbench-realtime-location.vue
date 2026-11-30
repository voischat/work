<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'

import { useI18n } from 'vue-i18n'
import RealtimeLocationPanel from '~/components/RealtimeLocationPanel.vue'
import { useDeptList } from '~/composables/useDeptList'
import { useGroupList } from '~/composables/useGroupList'

definePage({
  path: '/workbench/realtime-location',
  name: '/workbench/realtime-location',
  meta: {
    name: 'submenu.realtime-location',
  },
})

const { t } = useI18n()

const selectedType = shallowRef<'dept' | 'group'>('group')
const selectedId = shallowRef<number | undefined>(undefined)

const { deptOptions } = useDeptList()
const { groupOptions } = useGroupList()

const currentOptions = computed(() => {
  return selectedType.value === 'dept'
    ? deptOptions.value
    : groupOptions.value
})

watch(selectedType, () => {
  selectedId.value = undefined
})
</script>

<template>
  <UiPageHeader :title="$t($route.meta.name || '')" flush @back="$router.back">
    <div h-full min-h-0 flex flex-col>
      <div flex shrink-0 items-center gap-2 p-4 bg-base>
        <UiRadioGroup
          v-model="selectedType"
          type="button"
          class="shrink-0 h-8 max-md:h-9! items-center p-0.5! [&_.ui-radio-button]:m-0!"
        >
          <UiRadio value="group">
            {{ t('group.name') }}
          </UiRadio>
          <UiRadio value="dept">
            {{ t('dept.name') }}
          </UiRadio>
        </UiRadioGroup>

        <UiSelect
          v-model="selectedId"
          :options="currentOptions"
          :placeholder="t('hint.please-select')"
          class="min-w-0 flex-1 max-w-60"
        />
      </div>

      <RealtimeLocationPanel :id="selectedId" :type="selectedType" class="flex-1 min-h-0" />
    </div>
  </UiPageHeader>
</template>
