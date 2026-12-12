<script setup lang="ts">
import type { TableColumn } from '../src/utils/tableModel'
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

import DataTable from '../src/components/DataTable.vue'
import UiAvatar from '../src/components/ui/UiAvatar.vue'
import UiButton from '../src/components/ui/UiButton.vue'
import UiCheckbox from '../src/components/ui/UiCheckbox.vue'
import UiInput from '../src/components/ui/UiInput.vue'
import UiLink from '../src/components/ui/UiLink.vue'
import UiSwitch from '../src/components/ui/UiSwitch.vue'
import UiTag from '../src/components/ui/UiTag.vue'

const tones = [
  'gray',
  'green',
  'blue',
  'arcoblue',
  'red',
  'orangered',
  'magenta',
  'purple',
] as const
const { t } = useI18n()

const switchOn = shallowRef(true)
const checkbox = shallowRef(true)

interface GalleryRow {
  name: string
  type: number
  created: string
}

const columns: TableColumn<GalleryRow>[] = [
  { key: 'name', title: '名称' },
  { key: 'type', title: '类型' },
  { key: 'created', title: '创建日期' },
]

const rows: GalleryRow[] = [
  { name: '测试成员', type: 0, created: '2026-11-17' },
  { name: 'reprotest01', type: 1, created: '2026-12-02' },
]
</script>

<template>
  <div
    data-testid="gallery"
    class="min-w-120 space-y-6 bg-bg-1 p-6 text-text-1"
  >
    <section class="space-y-2">
      <UiButton variant="primary">
        {{ t('testing.gallery.primary-action') }}
      </UiButton>
      <UiButton>{{ t('testing.gallery.secondary-action') }}</UiButton>
      <UiButton variant="outline">
        {{ t('testing.gallery.outline-action') }}
      </UiButton>
      <UiButton variant="primary" disabled>
        {{ t('testing.gallery.disabled-action') }}
      </UiButton>
    </section>

    <section class="flex flex-wrap items-center gap-2">
      <UiTag
        v-for="tone in tones"
        :key="tone"
        :color="tone"
      >
        {{ tone }}
      </UiTag>
    </section>

    <section class="w-80 space-y-2">
      <UiInput :placeholder="t('testing.gallery.input-placeholder')" />
      <UiInput :model-value="t('testing.gallery.input-filled')" />
      <UiInput :model-value="t('testing.gallery.input-disabled')" disabled />
    </section>

    <section class="flex items-center gap-6">
      <UiSwitch v-model="switchOn" />
      <UiCheckbox v-model="checkbox">
        {{ t('testing.gallery.checkbox') }}
      </UiCheckbox>
      <UiLink>
        {{ t('testing.gallery.link') }}
      </UiLink>
      <UiAvatar />
    </section>

    <section>
      <DataTable
        :columns="columns"
        :data="rows"
        :total="2"
        :page="1"
        selectable
        row-key="name"
      />
    </section>
  </div>
</template>
