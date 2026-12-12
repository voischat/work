<script setup lang="ts">
import type { TableColumn } from '../src/utils/tableModel'
import { shallowRef } from 'vue'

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
    class="min-w-120 space-y-6 bg-[var(--ui-color-bg-1)] p-6 text-[var(--ui-color-text-1)]"
  >
    <section class="space-y-2">
      <UiButton variant="primary">
        主操作
      </UiButton>
      <UiButton>次操作</UiButton>
      <UiButton variant="outline">
        描边按钮
      </UiButton>
      <UiButton variant="primary" disabled>
        禁用按钮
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
      <UiInput placeholder="输入框占位" />
      <UiInput model-value="已填写的输入框" />
      <UiInput model-value="禁用输入框" disabled />
    </section>

    <section class="flex items-center gap-6">
      <UiSwitch v-model="switchOn" />
      <UiCheckbox v-model="checkbox">
        复选框
      </UiCheckbox>
      <UiLink>
        链接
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
